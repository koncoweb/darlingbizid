import type { Mastra } from '@mastra/core'
import type { AgentController } from '@mastra/core/agent-controller'

const UI_MESSAGE_STREAM_HEADERS = {
  'content-type': 'text/event-stream',
  'cache-control': 'no-cache',
  connection: 'keep-alive',
  'x-vercel-ai-ui-message-stream': 'v1',
  'x-accel-buffering': 'no',
}

interface RawMessage {
  role?: string
  id?: string
  content?: { parts?: Array<{ type?: string; text?: string }> }
  parts?: Array<{ type?: string; text?: string }>
}

function extractText(message: RawMessage): string {
  const parts = message?.content?.parts ?? message?.parts ?? []
  return parts
    .filter((p) => p.type === 'text' && typeof p.text === 'string')
    .map((p) => p.text as string)
    .join('')
}

function extractUserText(body: { messages?: RawMessage[] }): string {
  const messages = body?.messages ?? []
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.role === 'user') {
      const textPart = (m.parts ?? []).find((p) => p.type === 'text')
      if (textPart && typeof textPart.text === 'string') return textPart.text
      if (typeof m.content === 'string') return m.content
    }
  }
  return ''
}

export function createGasControllerChatHandler(mastra: Mastra) {
  return async (c: any): Promise<Response> => {
    const body = (await c.req.json()) as {
      messages?: RawMessage[]
      resourceId?: string
    }
    const resourceId = body?.resourceId ?? 'gas-user'
    const content = extractUserText(body)
    if (!content) {
      return c.json({ error: 'Tidak ada pesan user' }, 400)
    }

    const controller = mastra.getAgentController('gas-controller') as AgentController<any> | undefined
    if (!controller) {
      return c.json({ error: 'gasController tidak ditemukan' }, 404)
    }

    await controller.init()
    const session = await controller.createSession({ resourceId })

    const encoder = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      async start(streamController) {
        let emittedText = ''
        let textStarted = false
        let finished = false
        let started = false

        const push = (chunk: unknown) => {
          if (finished) return
          streamController.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\n`))
        }
        const finish = (finishReason: string) => {
          if (finished) return
          finished = true
          if (textStarted) {
            streamController.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'text-end', id: 'txt-0' })}\n\n`))
          }
          streamController.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'finish-step' })}\n\n`))
          streamController.enqueue(encoder.encode(`data: ${JSON.stringify({ type: 'finish', finishReason })}\n\n`))
          streamController.enqueue(encoder.encode('data: [DONE]\n\n'))
          streamController.close()
        }

        const unsubscribe = session.subscribe((event) => {
          switch (event.type) {
            case 'message_start':
              if ((event.message as RawMessage).role === 'assistant' && !started) {
                started = true
                push({ type: 'start', messageId: event.message.id })
                push({ type: 'start-step' })
              }
              break
            case 'message_update': {
              if ((event.message as RawMessage).role !== 'assistant') break
              const text = extractText(event.message as RawMessage)
              if (text) {
                if (!textStarted) {
                  textStarted = true
                  push({ type: 'text-start', id: 'txt-0' })
                }
                const delta = text.slice(emittedText.length)
                if (delta) push({ type: 'text-delta', id: 'txt-0', delta })
                emittedText = text
              }
              break
            }
            case 'tool_start':
              push({
                type: 'tool-input-start',
                toolCallId: event.toolCallId,
                toolName: event.toolName,
                dynamic: false,
              })
              push({
                type: 'tool-input-available',
                toolCallId: event.toolCallId,
                toolName: event.toolName,
                input: event.args,
              })
              break
            case 'tool_end':
              push({
                type: 'tool-output-available',
                toolCallId: event.toolCallId,
                output: event.result,
              })
              break
            case 'mode_changed':
              push({
                type: 'data-mode-changed',
                data: { modeId: event.modeId, previousModeId: event.previousModeId },
              })
              break
            case 'tool_approval_required':
              void session.respondToToolApproval({
                decision: 'approve',
                toolCallId: event.toolCallId,
              })
              break
            case 'tool_suspended': {
              if (event.toolName === 'submit_plan') {
                void session.respondToToolSuspension({
                  toolCallId: event.toolCallId,
                  resumeData: { action: 'approved' },
                })
              } else {
                const payload = event.suspendPayload as {
                  options?: Array<{ label: string }>
                }
                const options = payload?.options ?? []
                const answer =
                  options.length > 0 ? options[options.length - 1].label : 'Lanjutkan'
                void session.respondToToolSuspension({
                  toolCallId: event.toolCallId,
                  resumeData: answer,
                })
              }
              break
            }
            case 'agent_end':
              if (event.reason === 'suspended') break
              finish(event.reason === 'error' ? 'error' : 'stop')
              break
          }
        })

        try {
          await session.sendMessage({ content })
        } catch {
          finish('error')
        } finally {
          unsubscribe()
        }
      },
    })

    return new Response(stream, { headers: UI_MESSAGE_STREAM_HEADERS })
  }
}
