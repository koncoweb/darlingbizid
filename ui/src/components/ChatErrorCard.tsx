import { RefreshCcwIcon, TimerIcon, ServerOffIcon, WalletIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Message, MessageContent } from '@/components/ai-elements/message'
import { cn } from '@/lib/utils'
import { getChatErrorInfo } from '@/lib/chat-errors'

const TONE_STYLES: Record<string, string> = {
  credit:
    'border-amber-300/70 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/40',
  rate: 'border-sky-300/70 bg-sky-50 dark:border-sky-800/60 dark:bg-sky-950/40',
  provider:
    'border-rose-300/70 bg-rose-50 dark:border-rose-800/60 dark:bg-rose-950/40',
  generic:
    'border-stone-200/80 bg-white dark:border-border/70 dark:bg-card',
}

const TONE_ICON: Record<string, typeof WalletIcon> = {
  credit: WalletIcon,
  rate: TimerIcon,
  provider: ServerOffIcon,
  generic: ServerOffIcon,
}

export default function ChatErrorCard({
  error,
  onRetry,
}: {
  error: unknown
  onRetry: () => void
}) {
  const info = getChatErrorInfo(error)
  const Icon = TONE_ICON[info.tone] ?? ServerOffIcon
  const message = error instanceof Error ? error.message : ''

  return (
    <Message from="assistant">
      <MessageContent>
        <div
          className={cn(
            'shadow-atelier-xs rounded-2xl border p-4',
            TONE_STYLES[info.tone],
          )}
        >
          <div className="flex items-start gap-3">
            <span className="shadow-atelier-xs flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/80 dark:bg-card">
              <Icon className="size-4 text-stone-700 dark:text-foreground" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="text-sm font-bold text-stone-900 dark:text-foreground">
                  {info.title}
                </h4>
                <span className="rounded-md bg-stone-950/5 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-500 dark:bg-white/10 dark:text-muted-foreground">
                  {info.code}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-muted-foreground">
                {info.desc}
              </p>
              {info.tone === 'credit' && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-stone-500 dark:text-muted-foreground">
                  Sistem kredit BOLO nantinya memakai jalur ini — untuk saat ini,
                  isi ulang langsung di dashboard provider (Sumopod/OpenRouter).
                </p>
              )}
              {message && message !== info.desc && (
                <details className="mt-2 text-[11px] text-stone-500 dark:text-muted-foreground">
                  <summary className="cursor-pointer font-semibold hover:text-stone-800 dark:hover:text-foreground">
                    Detail teknis
                  </summary>
                  <p className="mt-1 font-mono break-all">{message}</p>
                </details>
              )}
              <div className="mt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRetry}
                  className="shadow-atelier-xs rounded-xl border-stone-200/80 bg-white hover:bg-stone-50 active:scale-[0.98] dark:border-border/70 dark:bg-card"
                >
                  <RefreshCcwIcon className="size-3.5" />
                  Coba lagi
                </Button>
              </div>
            </div>
          </div>
        </div>
      </MessageContent>
    </Message>
  )
}
