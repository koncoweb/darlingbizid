import { Agent } from '@mastra/core/agent'
import { calculatorTool } from '../tools/calculator-tool.ts'
import { datetimeTool } from '../tools/datetime-tool.ts'
import { modelChain } from '../models/sumopod.ts'

export const codingAssistant = new Agent({
  id: 'coding-assistant',
  name: 'Coding Assistant',
  instructions: `
    Kamu adalah asisten pemrograman ahli. 
    Bantu pengguna dengan pertanyaan koding, debugging, dan penulisan kode.
    
    Selalu berikan contoh kode yang jelas dan bisa langsung digunakan.
    Jelaskan konsep dengan sederhana.
    Gunakan bahasa Indonesia untuk penjelasan, tetapi gunakan kode dalam bahasa Inggris.
  `,
  model: modelChain(['deepseek-v4-pro', 'gpt-5-nano', 'gpt-4o-mini']),
  tools: { calculatorTool, datetimeTool },
})
