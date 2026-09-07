import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const calculatorTool = createTool({
  id: 'calculator',
  description: 'Evaluate a mathematical expression and return the numeric result.',
  inputSchema: z.object({
    expression: z.string().describe('The math expression to evaluate, e.g. "2 + 2 * 5"'),
  }),
  outputSchema: z.object({
    expression: z.string(),
    result: z.number(),
  }),
  execute: async ({ expression }) => {
    const result = Function(`'use strict'; return (${expression})`)()
    return { expression, result }
  },
})
