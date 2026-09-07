// preview-server.ts
import { mastra } from './src/mastra/index.ts'

async function main() {
  console.log('🚀 Starting Mastra Customer Service Preview Server...')
  console.log('=' .repeat(60))
  
  // Test the customer service agent
  console.log('\n🧪 Testing Customer Service Agent...')
  const agent = mastra.getAgentById('customer-service-agent')
  
  if (!agent) {
    console.error('❌ Customer service agent not found!')
    process.exit(1)
  }
  
  console.log(`✅ Agent found: ${agent.name}`)
  console.log(`   Model: ${agent.model}`)
  console.log(`   Tools: ${Object.keys(agent.tools || {}).join(', ')}`)
  
  // Test with a sample query
  console.log('\n💬 Testing with sample query...')
  try {
    const response = await agent.generate('Halo, saya butuh bantuan tentang pesanan saya')
    console.log('\n🤖 Agent Response:')
    console.log(response.text)
    
    if (response.toolCalls?.length) {
      console.log('\n🔧 Tools called:')
      response.toolCalls.forEach((tc, i) => {
        console.log(`  ${i + 1}. ${tc.toolName}`)
      })
    }
    
    console.log('\n✅ Customer Service Agent is working!')
    
  } catch (error) {
    console.error('\n❌ Error testing agent:', error instanceof Error ? error.message : 'Unknown error')
    process.exit(1)
  }
  
  // Show available agents
  console.log('\n📋 Available Agents:')
  const agents = mastra.listAgents()
  if (Array.isArray(agents)) {
    agents.forEach((agent, i) => {
      console.log(`  ${i + 1}. ${agent.name} (${agent.id})`)
    })
  } else {
    // Handle object return type
    Object.values(agents).forEach((agent: any, i: number) => {
      console.log(`  ${i + 1}. ${agent.name} (${agent.id})`)
    })
  }
  
  // Show API routes
  console.log('\n🔌 API Routes:')
  console.log('  - POST /api/chat/customer-service')
  console.log('  - GET  /api/agents')
  
  // Instructions
  console.log('\n' + '='.repeat(60))
  console.log('✅ Mastra Server is ready!')
  console.log('=' .repeat(60))
  console.log('\n📝 Next Steps:')
  console.log('  1. Start the Mastra server:')
  console.log('     npm run dev')
  console.log('\n  2. Test the API:')
  console.log('     curl -X POST http://localhost:4111/api/chat/customer-service \\')
  console.log('       -H "Content-Type: application/json" \\')
  console.log('       -d \'{"messages": [{"role": "user", "content": "Halo, saya butuh bantuan"}]}\'')
  console.log('\n  3. Integrate with React frontend:')
  console.log('     import { useChat } from \'@ai-sdk/react\'')
  console.log('     const { messages, sendMessage } = useChat({')
  console.log('       transport: new DefaultChatTransport({')
  console.log('         api: \'http://localhost:4111/api/chat/customer-service\'')
  console.log('       })')
  console.log('     })')
  console.log('\n  4. Run the customer portal UI:')
  console.log('     npx tsx preview-ui.ts')
  console.log('\n' + '='.repeat(60))
}

main().catch(error => {
  console.error('❌ Preview failed:', error)
  process.exit(1)
})