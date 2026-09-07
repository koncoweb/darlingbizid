// run-mastra-server.ts
import { mastra } from './src/mastra/index.ts'

const agentId = process.argv[2] || 'laguna-agent'
const prompt = process.argv.slice(3).join(' ') || 'Halo, siapa kamu dan sebutkan kegunaan tools yang kamu miliki?'

const agent = mastra.getAgentById(agentId)
if (!agent) {
  console.error(`Agent "${agentId}" tidak ditemukan. Pilihan: laguna-agent, nemotron-agent, north-code-agent`)
  process.exit(1)
}

console.log(`[${agent.name}] ${prompt}`)
console.log('=' .repeat(50))

try {
  const response = await agent.generate(prompt)
  console.log('\n🤖 Response:')
  console.log(response.text)
  
  if (response.toolCalls?.length) {
    console.log('\n🔧 Tools yang dipanggil:')
    response.toolCalls.forEach((tc, i) => {
      console.log(`  ${i + 1}. ${tc.toolName}: ${JSON.stringify(tc.args, null, 4)}`)
    })
  }
  
  if (response.toolResults?.length) {
    console.log('\n📊 Hasil Tools:')
    response.toolResults?.forEach((tr, i) => {
      console.log(`  ${i + 1}. ${JSON.stringify(tr, null, 4)}`)
    })
  }
  
  console.log('\n✅ Agent berhasil menyelesaikan permintaan!')  
} catch (error) {
  console.error('\n❌ Error:', error instanceof Error ? error.message : 'Unknown error')
  process.exit(1)
}
