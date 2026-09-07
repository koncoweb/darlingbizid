import { useEffect, useState } from 'react'
import { CheckIcon } from 'lucide-react'

interface ToastItem {
  id: number
  message: string
}

let pushToast: ((message: string) => void) | null = null
let toastSeq = 0

export function toast(message: string) {
  pushToast?.(message)
}

export default function Toaster() {
  const [items, setItems] = useState<ToastItem[]>([])

  useEffect(() => {
    pushToast = (message: string) => {
      const id = ++toastSeq
      setItems((prev) => [...prev.slice(-2), { id, message }])
      setTimeout(() => {
        setItems((prev) => prev.filter((t) => t.id !== id))
      }, 2600)
    }
    return () => {
      pushToast = null
    }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="pointer-events-none fixed right-6 bottom-6 z-50 flex flex-col gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className="shadow-atelier-modal pointer-events-auto flex items-center gap-2 rounded-2xl border border-stone-800 bg-stone-950 px-4 py-2.5 text-xs font-semibold text-stone-50 dark:border-border dark:bg-card dark:text-foreground"
        >
          <CheckIcon className="size-4 shrink-0 text-emerald-400" />
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}
