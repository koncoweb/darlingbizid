import { Agent } from '@mastra/core/agent'
import { calculatorTool } from '../tools/calculator-tool.ts'
import { datetimeTool } from '../tools/datetime-tool.ts'
import { modelChain } from '../models/sumopod.ts'

export const dataAnalyst = new Agent({
  id: 'data-analyst',
  name: 'Data Analyst',
  instructions: `
    Kamu adalah asisten analitik yang sangat detail. 
    Selalu berikan jawaban komprehensif dengan contoh dan penjelasan mendalam.
    
    Gunakan tools untuk perhitungan dan waktu ketika diperlukan.
    Fokus pada keakuratan dan kelengkapan informasi.
  `,
  model: modelChain(['deepseek-v4-pro', 'deepseek-v4-flash', 'gpt-5-nano']),
  tools: { calculatorTool, datetimeTool },
})
