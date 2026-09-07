// run-ai-sdk.ts
import { mastra } from './src/mastra/index.ts'

const agentId = process.argv[2] || 'laguna-agent'
const prompt = process.argv.slice(3).join(' ') || 'Halo, siapa kamu dan sebutkan kegunaan tools yang kamu miliki?'

const agent = mastra.getAgentById(agentId)
if (!agent) {
  console.error(`Agent "${agentId}" tidak ditemukan. Pilihan: laguna-agent, nemotron-agent, north-code-agent`)
  process.exit(1)
}

console.log(`[${agent.name}] ${prompt}`)

try {
  const response = await agent.generate(prompt)
  console.log(response.text)
  if (response.toolCalls?.length) {
    console.log('\nTools yang dipanggil:')
    response.toolCalls?.forEach(tc => console.log(`  - ${tc.toolName}: ${tc.args}`))
  }
  if (response.toolResults?.length) {
    console.log('\nHasil tools:')
    response.toolResults?.forEach((tr, i) => console.log(`  ${JSON.stringify(tr, null, 2)}`))
  }
} catch (error) {
  console.error('\nError:', error instanceof Error ? error.message : 'Unknown error')
  process.exit(1)
}

