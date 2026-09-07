import { createWorkflow, createStep } from '@mastra/core/workflows'
import { z } from 'zod'
import { buildBundle } from '../tools/gas-bundle-tool.ts'

const bundleStep = createStep({
  id: 'gas-bundle-step',
  inputSchema: z.object({ appName: z.string().optional() }),
  outputSchema: z.object({
    appName: z.string(),
    files: z.array(z.string()),
    message: z.string(),
  }),
  execute: async ({ inputData }) => {
    const result = buildBundle()
    if (inputData.appName) {
      result.appName = inputData.appName
    }
    return { appName: result.appName, files: result.files, message: result.message }
  },
})

const exportStep = createStep({
  id: 'gas-export-step',
  inputSchema: z.object({
    appName: z.string(),
    files: z.array(z.string()),
    message: z.string(),
  }),
  outputSchema: z.object({ summary: z.string() }),
  execute: async ({ inputData }) => {
    return {
      summary: `${inputData.message}\n\nFile: ${inputData.files.join(', ')}`,
    }
  },
})

export const gasBuildWorkflow = createWorkflow({
  id: 'gas-build-workflow',
  inputSchema: z.object({ appName: z.string().optional() }),
  outputSchema: z.object({ summary: z.string() }),
})
  .then(bundleStep)
  .then(exportStep)
  .commit()
