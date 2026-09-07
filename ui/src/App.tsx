import { useState } from 'react'
import ChatWindow from './components/ChatWindow'
import AgentHome from './components/AgentHome'
import SettingsModal from './components/SettingsModal'
import Toaster from './components/Toaster'

function App() {
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)

  return (
    <>
      {activeAgentId === null ? (
        <AgentHome
          onPick={setActiveAgentId}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      ) : (
        <ChatWindow
          key={activeAgentId}
          initialAgentId={activeAgentId}
          onBackHome={() => setActiveAgentId(null)}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />
      )}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />
      <Toaster />
    </>
  )
}

export default App
