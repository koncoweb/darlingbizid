import { Agent } from '@mastra/core/agent'
import { calculatorTool } from '../tools/calculator-tool.ts'
import { datetimeTool } from '../tools/datetime-tool.ts'
import { modelChain } from '../models/sumopod.ts'

export const generalAssistant = new Agent({
  id: 'general-assistant',
  name: 'General Assistant',
  instructions: `
    Kamu adalah asisten AI yang ramah dan informatif. 
    Selalu jawab dengan jelas dan singkat, gunakan bahasa Indonesia jika pengguna bertanya dalam bahasa Indonesia.
    
    Kamu memiliki akses ke tools untuk perhitungan dan mendapatkan waktu.
    Gunakan tools ini ketika diperlukan untuk memberikan jawaban yang akurat.
  `,
  model: modelChain(['deepseek-v4-flash', 'gpt-4o-mini', 'gpt-5-nano']),
  tools: { calculatorTool, datetimeTool },
})
