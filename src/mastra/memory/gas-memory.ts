import 'dotenv/config'
import { z } from 'zod'
import { Memory } from '@mastra/memory'
import { LibSQLStore } from '@mastra/libsql'

export const GasProjectSchema = z.object({
  appName: z.string().default(''),
  appType: z.string().default('webapp'),
  description: z.string().default(''),
  files: z
    .array(z.object({ path: z.string(), content: z.string() }))
    .default([]),
  spec: z.record(z.string(), z.any()).default({}),
  deployStatus: z.enum(['draft', 'previewed', 'bundled']).default('draft'),
})

export type GasProject = z.infer<typeof GasProjectSchema>

export const gasStorage = new LibSQLStore({
  id: 'gas-storage',
  url: process.env.GAS_DB_URL || 'file:./mastra.db',
})

export const gasMemory = new Memory({
  storage: gasStorage,
  options: {
    lastMessages: 30,
    workingMemory: {
      enabled: true,
      scope: 'thread',
      schema: GasProjectSchema,
    },
    observationalMemory: {
      model: 'openrouter/cohere/north-mini-code:free',
      scope: 'resource',
    },
  },
})
