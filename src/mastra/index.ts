import 'dotenv/config'
import { Mastra } from '@mastra/core'
import { toAISdkStream, withSseHeartbeat } from '@mastra/ai-sdk'
import { registerApiRoute } from '@mastra/core/server'
import { workflowRoute } from '@mastra/ai-sdk'
import { createUIMessageStreamResponse } from 'ai'
import { customerServiceAgent } from './agents/customer-service.ts'
import { generalAssistant } from './agents/general-assistant.ts'
import { dataAnalyst } from './agents/data-analyst.ts'
import { codingAssistant } from './agents/coding-assistant.ts'
import { spreadsheetExpertAgent } from './agents/spreadsheet-expert.ts'
import { gasBuilder } from './agents/gas-builder.ts'
import { gasBuildWorkflow } from './workflows/gas-build-workflow.ts'
import { gasStorage } from './memory/gas-memory.ts'
import { gasController } from './controller/gas-controller.ts'
import { createGasControllerChatHandler } from './routes/gas-controller-chat.ts'
import { readWorkspaceFile } from './tools/gas-project-store.ts'
import { resolveModelConfig } from './models/catalog.ts'
import { classifyProviderError } from './models/provider-errors.ts'

const DEFAULT_MODEL = 'default'

export const mastra = new Mastra({
  agents: {
    'customer-service-agent': customerServiceAgent,
    'general-assistant': generalAssistant,
    'data-analyst': dataAnalyst,
    'coding-assistant': codingAssistant,
    'spreadsheet-expert-agent': spreadsheetExpertAgent,
    'gas-builder': gasBuilder,
  },
  workflows: {
    gasBuildWorkflow,
  },
  storage: gasStorage,
  agentControllers: {
    'gas-controller': gasController,
  },
  server: {
    middleware: [
      async (c, next) => {
        if (c.req.method === 'POST') {
          try {
            const clonedReq = c.req.raw.clone()
            const body = await clonedReq.json()

            // Set threadId and resourceId if present (for memory)
            if (body?.threadId) {
              c.get('requestContext').set('threadId', body.threadId)
            }
            if (body?.resourceId) {
              c.get('requestContext').set('resourceId', body.resourceId)
            }

            // Set any data from body.data into the RequestContext
            if (body?.data && typeof body.data === 'object') {
              for (const [key, value] of Object.entries(body.data)) {
                c.get('requestContext').set(key, value)
              }
            }
          } catch (e) {
            // Ignore JSON parsing errors
          }
        }

        await next()
      }
    ],
    apiRoutes: [
      registerApiRoute('/chat/:agentId', {
        method: 'POST',
        handler: async (c) => {
          const agentId = c.req.param('agentId')
          const body = await c.req.json()
          const messages = body?.messages ?? []
          const model = body?.model ?? DEFAULT_MODEL
          // threadId, resourceId, and any data from body.data are set by middleware and available in RequestContext

          let baseAgent: Exclude<Awaited<ReturnType<typeof mastra.getAgentById>>, undefined> | undefined
          try {
            baseAgent = mastra.getAgentById(agentId as Parameters<typeof mastra.getAgentById>[0])
          } catch {
            baseAgent = undefined
          }
          if (!baseAgent) {
            return c.json({ error: `Agent "${agentId}" tidak ditemukan`, code: 'NOT_FOUND' }, 404)
          }

          let agent = baseAgent
          if (model !== DEFAULT_MODEL) {
            try {
              agent = baseAgent.__fork()
              agent.__updateModel({ model: resolveModelConfig(model) })
            } catch (err) {
              return c.json(
                {
                  error: err instanceof Error ? err.message : 'Model tidak valid',
                  code: 'MODEL_NOT_FOUND',
                },
                400,
              )
            }
          }

          let result: Awaited<ReturnType<typeof agent.stream>>
          try {
            result = await agent.stream(messages)
          } catch (err) {
            const mapped = classifyProviderError(err)
            console.error(`[chat:${agentId}] ${mapped.code}:`, err instanceof Error ? err.message : err)
            return c.json({ error: mapped.message, code: mapped.code }, mapped.status)
          }
          const stream = toAISdkStream(result, { from: 'agent', version: 'v5' }) as ReadableStream

          return withSseHeartbeat(createUIMessageStreamResponse({ stream }), 15000)
        },
      }),
      workflowRoute({
        path: '/workflow/gas-build-workflow',
        workflow: 'gasBuildWorkflow',
      }),
      registerApiRoute('/gas-controller/chat', {
        method: 'POST',
        createHandler: async ({ mastra }) => createGasControllerChatHandler(mastra),
      }),
      registerApiRoute('/gas-preview/:file', {
        method: 'GET',
        handler: async (c) => {
          const file = c.req.param('file')
          const content = readWorkspaceFile(file)
          if (content === null) {
            return c.json({ error: `File "${file}" tidak ditemukan` }, 404)
          }
          const mime = file.endsWith('.html')
            ? 'text/html'
            : file.endsWith('.json')
              ? 'application/json'
              : file.endsWith('.js') || file.endsWith('.gs')
                ? 'text/javascript'
                : 'text/plain'
          return new Response(content, {
            headers: {
              'content-type': `${mime}; charset=utf-8`,
              'cache-control': 'no-cache',
            },
          })
        },
      }),
    ],
  },
})
