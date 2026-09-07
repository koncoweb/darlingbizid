import { useState } from 'react'
import { CheckIcon, CopyIcon } from 'lucide-react'
import { MessageAction } from './ai-elements/message'
import { toast } from './Toaster'

export default function CopyAction({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast('Jawaban tersalin ke clipboard')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard tidak tersedia
    }
  }

  return (
    <MessageAction
      tooltip={copied ? 'Tersalin' : 'Salin'}
      label="Salin jawaban"
      onClick={handleCopy}
    >
      {copied ? (
        <CheckIcon className="size-3.5 text-emerald-500" />
      ) : (
        <CopyIcon className="size-3.5" />
      )}
    </MessageAction>
  )
}
