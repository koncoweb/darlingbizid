import { useEffect, useRef, useState } from 'react'
import {
  MastraClient,
  agentControllerMessageText,
  isKnownAgentControllerEvent,
} from '@mastra/client-js'
import type { AgentControllerEvent } from '@mastra/client-js'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card'
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageActions,
} from '@/components/ai-elements/message'
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from '@/components/ai-elements/conversation'
import {
  Reasoning,
  ReasoningTrigger,
  ReasoningContent,
} from '@/components/ai-elements/reasoning'
import {
  ChainOfThought,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
  ChainOfThoughtContent,
} from '@/components/ai-elements/chain-of-thought'
import { Suggestions, Suggestion } from '@/components/ai-elements/suggestion'
import {
  Queue,
  QueueList,
  QueueItem,
  QueueItemIndicator,
  QueueItemContent,
} from '@/components/ai-elements/queue'
import {
  Plan,
  PlanHeader,
  PlanTitle,
  PlanDescription,
  PlanTrigger,
  PlanContent,
  PlanFooter,
} from '@/components/ai-elements/plan'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputTools,
  PromptInputSubmit,
  PromptInputSelect,
  PromptInputSelectTrigger,
  PromptInputSelectValue,
  PromptInputSelectContent,
  PromptInputSelectGroup,
  PromptInputSelectLabel,
  PromptInputSelectItem,
} from '@/components/ai-elements/prompt-input'
import { MODEL_TIERS, MODEL_CATALOG, DEFAULT_MODEL, modelLabel } from '@/lib/models'
import ThemeToggle from './ThemeToggle'
import CopyAction from './CopyAction'
import GasPreviewPanel from './GasPreviewPanel'
import {
  MODE_LABELS,
  SUGGESTIONS,
  QUICK_ACTIONS,
  toolLabel,
  type FileInfo,
} from '@/lib/gas'
import {
  LoaderCircleIcon,
  EyeIcon,
  CheckIcon,
  WrenchIcon,
  FileCodeIcon,
  CompassIcon,
  MessageSquareIcon,
  RotateCcwIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  SettingsIcon,
} from 'lucide-react'

function toFullModelId(id: string): string {
  if (id === DEFAULT_MODEL || id.startsWith('openrouter/') || id.startsWith('google/')) return id
  return `sumopod/${id}`
}

interface ChatMsg {
  id: string
  role: 'user' | 'assistant'
  text: string
}

interface ToolStep {
  toolCallId: string
  toolName: string
  status: 'running' | 'done' | 'error'
}

interface BundleInfo {
  instructions: string
  files: string[]
  message: string
}

interface TaskItem {
  id: string
  content: string
  status: 'pending' | 'in_progress' | 'completed'
}

type HITL =
  | { kind: 'approval'; toolCallId: string; toolName: string }
  | { kind: 'plan'; toolCallId: string; path: string }
  | {
    kind: 'ask'
    toolCallId: string
    question: string
    options: { label: string }[]
    selectionMode: string
  }
  | null

const RESOURCE_ID = 'gas-browser-user'

function extractReasoning(message: {
  content?: { parts?: Array<Record<string, unknown>> }
}): string {
  const parts = message.content?.parts ?? []
  const chunks: string[] = []
  for (const p of parts) {
    if (p.type !== 'reasoning') continue
    const r = p.reasoning as string | undefined
    if (typeof r === 'string' && r) chunks.push(r)
    const details = p.details as Array<{ type?: string; text?: string }> | undefined
    for (const d of details ?? []) {
      if (d.type === 'text' && d.text) chunks.push(d.text)
    }
  }
  return chunks.join('').trim()
}

function mergeFiles(prev: FileInfo[], incoming: FileInfo[]): FileInfo[] {
  const map = new Map(prev.map((f) => [f.path, f]))
  for (const f of incoming) map.set(f.path, f)
  return [...map.values()]
}

const BUNDLE_CODE_MARKER = '\n## Kode'

function summarizeBundleInstructions(instructions: string): {
  summary: string
  hasCode: boolean
} {
  const idx = instructions.indexOf(BUNDLE_CODE_MARKER)
  if (idx === -1) return { summary: instructions, hasCode: false }
  return {
    summary: `${instructions.slice(0, idx).trimEnd()}\n\n*Kode lengkap tersedia di panel Code — tidak ditampilkan di sini agar ringkas.*`,
    hasCode: true,
  }
}

function pickCodeFile(files: FileInfo[]): string | null {
  if (files.length === 0) return null
  return (
    files.find((f) => f.path === 'Code.gs')?.path ??
    files.find((f) => f.path.endsWith('.gs'))?.path ??
    files[0].path
  )
}

const StepActiveIcon = ({ className }: { className?: string }) => (
  <LoaderCircleIcon className={`animate-spin text-primary ${className ?? ''}`} />
)
const StepDoneIcon = ({ className }: { className?: string }) => (
  <CheckIcon className={`text-emerald-500 ${className ?? ''}`} />
)
const StepErrorIcon = ({ className }: { className?: string }) => (
  <WrenchIcon className={`text-destructive ${className ?? ''}`} />
)

export default function GasControllerChat({
  onBackHome,
  onOpenSettings,
}: {
  onBackHome?: () => void
  onOpenSettings?: () => void
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [hitl, setHitl] = useState<HITL>(null)
  const [mode, setMode] = useState('plan')
  const [running, setRunning] = useState(false)
  const [ready, setReady] = useState(false)
  const [input, setInput] = useState('')
  const [toolSteps, setToolSteps] = useState<ToolStep[]>([])
  const [reasoning, setReasoning] = useState('')
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewTitle, setPreviewTitle] = useState('Preview')
  const [modelId, setModelId] = useState<string>(DEFAULT_MODEL)
  const [bundle, setBundle] = useState<BundleInfo | null>(null)
  const [fileTree, setFileTree] = useState<FileInfo[]>([])
  const [previewMode, setPreviewMode] = useState<'preview' | 'code'>('preview')
  const [mobileView, setMobileView] = useState<'chat' | 'preview'>('chat')
  const [connectError, setConnectError] = useState(false)
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [alwaysAllowed, setAlwaysAllowed] = useState<string[]>([])
  const sessionRef = useRef<any>(null)
  const toolNamesRef = useRef<Map<string, string>>(new Map())
  const bundleRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    const client = new MastraClient({ baseUrl: '' })
    const session = client.getAgentController('gas-controller').session(RESOURCE_ID)
    sessionRef.current = session

    const handleEvent = (event: AgentControllerEvent) => {
      if (!isKnownAgentControllerEvent(event)) return
      switch (event.type) {
        case 'message_start':
          if (event.message.role === 'assistant') {
            setMessages((prev) => [
              ...prev,
              { id: event.message.id, role: 'assistant', text: '' },
            ])
          }
          break
        case 'message_update':
          if (event.message.role === 'assistant') {
            const text = agentControllerMessageText(event.message)
            const r = extractReasoning(event.message as never)
            if (r) setReasoning(r)
            setMessages((prev) =>
              prev.map((m) => (m.id === event.message.id ? { ...m, text } : m)),
            )
          }
          break
        case 'tool_start':
          toolNamesRef.current.set(event.toolCallId, event.toolName)
          setToolSteps((prev) => [
            ...prev,
            { toolCallId: event.toolCallId, toolName: event.toolName, status: 'running' },
          ])
          if (event.toolName === 'task_write') {
            const args = event.args as { tasks?: Array<Partial<TaskItem>> }
            if (args?.tasks) {
              setTasks(
                args.tasks.map((t, i) => ({
                  id: t.id ?? `t${i}`,
                  content: t.content ?? '',
                  status: t.status ?? 'pending',
                })),
              )
            }
          } else if (event.toolName === 'task_update') {
            const args = event.args as Partial<TaskItem>
            if (args.id) {
              setTasks((prev) =>
                prev.map((t) =>
                  t.id === args.id
                    ? {
                      ...t,
                      status: args.status ?? t.status,
                      content: args.content ?? t.content,
                    }
                    : t,
                ),
              )
            }
          } else if (event.toolName === 'task_complete') {
            const args = event.args as { id?: string }
            if (args.id) {
              setTasks((prev) =>
                prev.map((t) => (t.id === args.id ? { ...t, status: 'completed' } : t)),
              )
            }
          }
          break
        case 'tool_end': {
          setToolSteps((prev) =>
            prev.map((s) =>
              s.toolCallId === event.toolCallId
                ? { ...s, status: event.isError ? 'error' : 'done' }
                : s,
            ),
          )
          const name = toolNamesRef.current.get(event.toolCallId) ?? ''
          if (name === 'gasPreviewTool' || name === 'preview-gas-app') {
            const result = event.result as {
              html?: string
              title?: string
              previewUrl?: string
              fileContents?: FileInfo[]
            }
            if (result?.html) {
              setPreviewHtml(result.html)
              setPreviewTitle(result.title ?? 'Preview')
            }
            if (result?.previewUrl) setPreviewUrl(result.previewUrl)
            if (result?.fileContents?.length) {
              setFileTree((prev) => mergeFiles(prev, result.fileContents ?? []))
            }
          }
          if (name === 'gasBundleTool' || name === 'build-gas-bundle') {
            const result = event.result as {
              instructions?: string
              files?: string[]
              fileContents?: FileInfo[]
              message?: string
            }
            if (result?.instructions) {
              setBundle({
                instructions: result.instructions,
                files: result.files ?? [],
                message: result.message ?? '',
              })
            }
            if (result?.fileContents?.length) {
              setFileTree((prev) => mergeFiles(prev, result.fileContents ?? []))
            }
          }
          break
        }
        case 'tool_approval_required':
          setHitl({ kind: 'approval', toolCallId: event.toolCallId, toolName: event.toolName })
          break
        case 'tool_suspended': {
          const payload = event.suspendPayload as {
            path?: string
            question?: string
            options?: { label: string }[]
            selectionMode?: string
          }
          if (event.toolName === 'submit_plan') {
            setHitl({ kind: 'plan', toolCallId: event.toolCallId, path: payload?.path ?? '' })
          } else {
            setHitl({
              kind: 'ask',
              toolCallId: event.toolCallId,
              question: payload?.question ?? 'Ada pertanyaan',
              options: payload?.options ?? [],
              selectionMode: payload?.selectionMode ?? 'single_select',
            })
          }
          break
        }
        case 'mode_changed':
          setMode(event.modeId)
          break
        case 'agent_start':
          setRunning(true)
          setToolSteps([])
          setReasoning('')
          setBundle(null)
          setFileTree([])
          setSelectedFile(null)
          setTasks([])
          break
        case 'agent_end':
          setRunning(false)
          if (event.reason !== 'suspended') setHitl(null)
          break
      }
    }

      ; (async () => {
        try {
          await session.create()
          if (cancelled) return
          setReady(true)
          try {
            const rules = await session.getPermissions()
            const tools = (rules as { tools?: Record<string, string> })?.tools ?? {}
            setAlwaysAllowed(
              Object.entries(tools)
                .filter(([, policy]) => policy === 'allow')
                .map(([name]) => name),
            )
          } catch (e) {
            console.error('gagal memuat izin tool', e)
          }
          await session.subscribe({
            reconnect: true,
            onEvent: handleEvent,
            onError: (e) => console.error('controller error', e),
          })
        } catch (e) {
          console.error('controller init failed', e)
          if (!cancelled) setConnectError(true)
        }
      })()

    return () => {
      cancelled = true
    }
  }, [])

  const respondApproval = async (approved: boolean, always = false) => {
    if (!hitl || hitl.kind !== 'approval') return
    const { toolCallId, toolName } = hitl
    setHitl(null)
    if (approved && always) {
      try {
        await sessionRef.current?.setPermissionForTool(toolName, 'allow')
        setAlwaysAllowed((prev) => (prev.includes(toolName) ? prev : [...prev, toolName]))
      } catch (e) {
        console.error('gagal menyimpan izin tool', e)
      }
    }
    await sessionRef.current?.approveTool(toolCallId, approved)
  }

  const respondPlan = async (approved: boolean) => {
    if (!hitl || hitl.kind !== 'plan') return
    const { toolCallId, path } = hitl
    setHitl(null)
    await sessionRef.current?.respondToToolSuspension(toolCallId, {
      action: approved ? 'approved' : 'rejected',
      path,
      feedback: approved ? undefined : 'Tolong revisi rencananya.',
    })
  }

  const respondAsk = async (answer: string) => {
    if (!hitl || hitl.kind !== 'ask') return
    const toolCallId = hitl.toolCallId
    setHitl(null)
    await sessionRef.current?.respondToToolSuspension(toolCallId, answer)
  }

  const send = async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || !sessionRef.current) return
    setMessages((prev) => [...prev, { id: `user-${Date.now()}`, role: 'user', text: trimmed }])
    setInput('')
    setRunning(true)
    await sessionRef.current.sendMessage(trimmed)
  }

  const handleModelChange = async (id: string) => {
    setModelId(id)
    if (!sessionRef.current || id === DEFAULT_MODEL) return
    try {
      await sessionRef.current.switchModel(toFullModelId(id), { scope: 'thread' })
    } catch (e) {
      console.error('gagal ganti model', e)
    }
  }

  const hasSteps = toolSteps.length > 0

  const bundleSummary = bundle ? summarizeBundleInstructions(bundle.instructions) : null

  const jumpToCode = () => {
    const target = pickCodeFile(fileTree)
    if (target) setSelectedFile(target)
    setPreviewMode('code')
    setMobileView('preview')
  }

  return (
    <div className="flex h-dvh flex-col bg-[#F7F6F3] text-stone-800 antialiased selection:bg-stone-800 selection:text-white dark:bg-background dark:text-foreground">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-stone-200/80 bg-white/90 px-6 py-3.5 backdrop-blur-md transition-all dark:border-border/70 dark:bg-card/85">
        {onBackHome && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onBackHome}
            aria-label="Kembali ke daftar agent"
            title="Kembali ke daftar agent"
            className="shrink-0 rounded-xl hover:bg-stone-100 active:scale-95 dark:hover:bg-muted"
          >
            <ArrowLeftIcon className="size-4" />
          </Button>
        )}
        <div className="shadow-atelier-xs flex size-9 items-center justify-center rounded-xl bg-stone-900 text-stone-50 ring-1 ring-stone-900/10 dark:bg-primary dark:text-primary-foreground">
          <CompassIcon className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="flex min-w-0 items-center gap-2 truncate text-base font-bold tracking-[-0.02em] text-stone-950 dark:text-foreground">
            <span className="truncate">GAS Builder Multi-mode</span>
            <span
              title={`Model aktif: ${modelLabel(modelId)}`}
              className="shrink-0 rounded-full border border-stone-200/70 bg-stone-100 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-stone-600 uppercase dark:border-primary/20 dark:bg-primary/10 dark:text-primary"
            >
              {modelLabel(modelId)}
            </span>
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] leading-none text-stone-400 dark:text-muted-foreground">
            <span
              className={`inline-block size-2 rounded-full ${running ? 'animate-pulse bg-amber-400' : 'bg-emerald-500'
                }`}
            />
            <span className="font-bold text-stone-600 dark:text-foreground/80">{MODE_LABELS[mode] ?? mode}</span>
            {running ? ' · sedang bekerja…' : ready ? ' · siap' : connectError ? ' · gagal terhubung' : ' · menghubungkan…'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="shadow-inner flex items-center gap-1 rounded-2xl border border-stone-200/60 bg-stone-100/90 p-1 md:hidden dark:border-border dark:bg-muted/60" role="tablist" aria-label="Tampilan">
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'chat'}
              onClick={() => setMobileView('chat')}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs whitespace-nowrap transition-all duration-200 ${mobileView === 'chat'
                  ? 'shadow-atelier-xs bg-white font-bold text-stone-950 dark:bg-card dark:text-foreground'
                  : 'font-semibold text-stone-500 hover:text-stone-900 dark:text-muted-foreground dark:hover:text-foreground'
                }`}
            >
              <MessageSquareIcon className="size-3.5" />
              Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileView === 'preview'}
              onClick={() => setMobileView('preview')}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs whitespace-nowrap transition-all duration-200 ${mobileView === 'preview'
                  ? 'shadow-atelier-xs bg-white font-bold text-stone-950 dark:bg-card dark:text-foreground'
                  : 'font-semibold text-stone-500 hover:text-stone-900 dark:text-muted-foreground dark:hover:text-foreground'
                }`}
            >
              <EyeIcon className="size-3.5" />
              Preview
            </button>
          </div>
          <ThemeToggle />
          {onOpenSettings && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onOpenSettings}
              aria-label="Buka Pengaturan"
              title="Pengaturan (API Keys)"
              className="rounded-xl hover:bg-stone-100 active:scale-95 dark:hover:bg-muted"
            >
              <SettingsIcon className="size-4" />
            </Button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Kolom kiri: chat (lebar baca nyaman, penuh di mobile) */}
        <div
          className={`${mobileView === 'chat' ? 'flex' : 'hidden'} w-full min-w-0 shrink-0 flex-col border-r border-border/70 sm:w-[340px] md:flex lg:w-[380px] xl:w-[420px]`}
        >
          <Conversation className="relative bg-[#F7F6F3] dark:bg-background">
            <ConversationContent className="px-6 py-6">
              {messages.length === 0 && !running && (
                <ConversationEmptyState
                  title="GAS Builder"
                  description="Bangun aplikasi Google Apps Script dari percakapan — tanya, setujui rencana, lihat preview di kanan."
                  icon={
                    <div className="shadow-atelier-xs flex size-14 items-center justify-center rounded-2xl border border-stone-200/80 bg-white text-stone-800 dark:border-border dark:bg-card dark:text-primary">
                      <CompassIcon className="size-7" />
                    </div>
                  }
                >
                  <div className="w-full max-w-md">
                    <Suggestions>
                      {SUGGESTIONS.map((s) => (
                        <Suggestion key={s} suggestion={s} onClick={() => void send(s)} />
                      ))}
                    </Suggestions>
                  </div>
                </ConversationEmptyState>
              )}

              {connectError && !ready && (
                <Message from="assistant">
                  <MessageContent>
                    <p className="text-sm leading-relaxed text-destructive">
                      Gagal terhubung ke GAS controller. Pastikan backend (port 4111) berjalan, lalu muat ulang.
                    </p>
                    <div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => window.location.reload()}
                        className="shadow-atelier-xs rounded-xl border-stone-200/80 bg-white hover:bg-stone-50 active:scale-[0.98] dark:border-border/70 dark:bg-card"
                      >
                        <RotateCcwIcon className="size-3.5" />
                        Muat ulang
                      </Button>
                    </div>
                  </MessageContent>
                </Message>
              )}

              {messages.map((m) => (
                <Message key={m.id} from={m.role}>
                  <MessageContent>
                    {m.role === 'user' ? (
                      <p className="whitespace-pre-wrap text-sm">{m.text}</p>
                    ) : (
                      <MessageResponse>
                        {m.text || (running ? '…' : '')}
                      </MessageResponse>
                    )}
                  </MessageContent>
                  {m.role === 'assistant' && !running && m.text && (
                    <MessageActions>
                      <CopyAction text={m.text} />
                    </MessageActions>
                  )}
                </Message>
              ))}

              {reasoning && (
                <Reasoning isStreaming={running} defaultOpen={false}>
                  <ReasoningTrigger />
                  <ReasoningContent>{reasoning}</ReasoningContent>
                </Reasoning>
              )}

              {hasSteps && (
                <ChainOfThought defaultOpen>
                  <ChainOfThoughtHeader>
                    {running ? 'Agent sedang bekerja…' : 'Langkah yang dikerjakan'}
                  </ChainOfThoughtHeader>
                  <ChainOfThoughtContent>
                    {toolSteps.map((s) => (
                      <ChainOfThoughtStep
                        key={s.toolCallId}
                        label={`${toolLabel(s.toolName)}${alwaysAllowed.includes(s.toolName) ? ' · selalu diizinkan' : ''}`}
                        status={s.status === 'running' ? 'active' : 'complete'}
                        icon={
                          s.status === 'running'
                            ? StepActiveIcon
                            : s.status === 'error'
                              ? StepErrorIcon
                              : StepDoneIcon
                        }
                      />
                    ))}
                  </ChainOfThoughtContent>
                </ChainOfThought>
              )}

              {tasks.length > 0 && (
                <Queue>
                  <QueueList>
                    {tasks.map((t) => (
                      <QueueItem key={t.id}>
                        <div className="flex items-center gap-2">
                          <QueueItemIndicator completed={t.status === 'completed'} />
                          <QueueItemContent completed={t.status === 'completed'}>
                            {t.content}
                          </QueueItemContent>
                        </div>
                      </QueueItem>
                    ))}
                  </QueueList>
                </Queue>
              )}

              {hitl && (
                <div className="space-y-3">
                  {hitl.kind === 'approval' && (
                    <Card className="gap-3">
                      <CardHeader className="gap-1">
                        <CardTitle className="text-sm">Konfirmasi izin</CardTitle>
                        <CardDescription>
                          Izinkan menjalankan tool <code>{toolLabel(hitl.toolName)}</code>?
                          Pilih “Selalu izinkan” agar tool ini tidak meminta izin lagi di sesi ini.
                        </CardDescription>
                      </CardHeader>
                      <CardFooter className="flex-wrap gap-2">
                        <Button size="sm" onClick={() => respondApproval(true)}>
                          Izinkan sekali
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => respondApproval(true, true)}>
                          Selalu izinkan
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => respondApproval(false)}>
                          Tolak
                        </Button>
                      </CardFooter>
                    </Card>
                  )}

                  {hitl.kind === 'plan' && (
                    <Plan defaultOpen>
                      <PlanHeader>
                        <div className="space-y-1">
                          <PlanTitle>Rencana pembangunan</PlanTitle>
                          <PlanDescription>
                            {hitl.path || 'Rencana siap untuk disetujui.'}
                          </PlanDescription>
                        </div>
                        <PlanTrigger />
                      </PlanHeader>
                      <PlanContent>
                        <p className="text-sm text-muted-foreground">
                          Setujui untuk melanjutkan ke mode build, atau minta revisi.
                        </p>
                      </PlanContent>
                      <PlanFooter>
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => respondPlan(true)}>
                            Setujui rencana
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => respondPlan(false)}>
                            Minta revisi
                          </Button>
                        </div>
                      </PlanFooter>
                    </Plan>
                  )}

                  {hitl.kind === 'ask' && (
                    <Card className="gap-3">
                      <CardHeader className="gap-1">
                        <CardTitle className="text-sm">Pertanyaan</CardTitle>
                        <CardDescription>{hitl.question}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {hitl.options.length > 0 ? (
                          <div className="flex flex-col gap-2">
                            {hitl.options.map((o) => (
                              <Button
                                key={o.label}
                                size="sm"
                                variant="outline"
                                className="justify-start"
                                onClick={() => respondAsk(o.label)}
                              >
                                {o.label}
                              </Button>
                            ))}
                          </div>
                        ) : (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault()
                              const fd = new FormData(e.currentTarget)
                              const ans = String(fd.get('answer') ?? '')
                              if (ans) respondAsk(ans)
                            }}
                            className="flex gap-2"
                          >
                            <input
                              name="answer"
                              className="flex-1 rounded-md border bg-background px-3 py-1.5 text-sm"
                              placeholder="Jawaban Anda…"
                            />
                            <Button size="sm" type="submit">
                              Kirim
                            </Button>
                          </form>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {bundle && bundleSummary && (
                <div ref={bundleRef} className="scroll-mt-4">
                  <Message from="assistant">
                    <MessageContent>
                      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        📦 Instruksi berikutnya
                      </div>
                      {bundle.files.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {bundle.files.map((f) => (
                            <span
                              key={f}
                              className="rounded bg-muted px-2 py-0.5 font-mono text-xs"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                      <MessageResponse>{bundleSummary.summary}</MessageResponse>
                      {bundleSummary.hasCode && (
                        <div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={jumpToCode}
                            className="shadow-atelier-xs rounded-xl border-stone-200/80 bg-white hover:bg-stone-50 active:scale-[0.98] dark:border-border/70 dark:bg-card"
                          >
                            <FileCodeIcon className="size-3.5" />
                            Lihat kode di panel Code
                          </Button>
                        </div>
                      )}
                    </MessageContent>
                  </Message>
                </div>
              )}
            </ConversationContent>
            <ConversationScrollButton />
            {bundle && (
              <button
                type="button"
                onClick={() => bundleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                title="Lompat ke instruksi deploy"
                className="shadow-atelier absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-xl border border-stone-200/80 bg-white/80 px-3 py-1.5 text-xs font-bold text-stone-700 backdrop-blur-md transition-all hover:bg-white active:scale-95 dark:border-border/70 dark:bg-card/90 dark:text-muted-foreground"
              >
                <ArrowDownIcon className="size-3.5" />
                Instruksi deploy
              </button>
            )}
          </Conversation>

          {ready && !running && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto border-t border-stone-200/60 bg-white/70 px-6 py-2.5 backdrop-blur-sm dark:border-border/60 dark:bg-card/50">
              {QUICK_ACTIONS.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => void send(q.prompt)}
                  className="shadow-atelier-xs shrink-0 rounded-xl border border-stone-200/70 bg-stone-100 px-3.5 py-1.5 text-xs font-bold whitespace-nowrap text-stone-600 transition-all duration-200 hover:bg-stone-200/70 hover:text-stone-900 active:scale-[0.98] dark:border-border dark:bg-muted dark:text-muted-foreground dark:hover:text-foreground"
                >
                  <span className="mr-1">{q.icon}</span>
                  {q.label}
                </button>
              ))}
            </div>
          )}

          <footer className="sticky bottom-0 border-t border-stone-200/60 bg-white/70 px-6 py-4 backdrop-blur-sm dark:border-border/70 dark:bg-card/90">
            <PromptInput
              onSubmit={({ text }) => {
                if (text.trim()) void send(text)
              }}
              className="mx-auto max-w-2xl"
            >
              <div className="shadow-atelier-xs rounded-2xl border border-stone-200 bg-stone-50/80 px-4 py-3 transition-all duration-200 hover:bg-stone-50 focus-within:border-stone-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-stone-400/30 dark:border-border/70 dark:bg-background dark:focus-within:border-primary/50 dark:focus-within:ring-primary/10">
                <PromptInputTextarea
                  value={input}
                  onChange={(e) => setInput(e.currentTarget.value)}
                  placeholder="Ketik permintaan… (Enter untuk kirim, Shift+Enter untuk baris baru)"
                  disabled={!ready}
                />
                <PromptInputFooter className="mt-2">
                  <PromptInputTools>
                    <PromptInputSelect value={modelId} onValueChange={handleModelChange}>
                      <PromptInputSelectTrigger aria-label="Pilih model">
                        <PromptInputSelectValue />
                      </PromptInputSelectTrigger>
                      <PromptInputSelectContent>
                        <PromptInputSelectItem value={DEFAULT_MODEL}>
                          Default (agent)
                        </PromptInputSelectItem>
                        {MODEL_TIERS.map((tier) => (
                          <PromptInputSelectGroup key={tier.tier}>
                            <PromptInputSelectLabel>{tier.label}</PromptInputSelectLabel>
                            {MODEL_CATALOG.filter((m) => m.tier === tier.tier).map((m) => (
                              <PromptInputSelectItem key={m.id} value={m.id}>
                                <div className="flex w-full items-center justify-between gap-2">
                                  <span>{m.label}</span>
                                  {m.badge && (
                                    <span className="rounded bg-stone-200/60 px-1 py-0.2 text-[9px] font-bold text-stone-600 dark:bg-muted dark:text-muted-foreground">
                                      {m.badge}
                                    </span>
                                  )}
                                </div>
                              </PromptInputSelectItem>
                            ))}
                          </PromptInputSelectGroup>
                        ))}
                      </PromptInputSelectContent>
                    </PromptInputSelect>
                  </PromptInputTools>
                  <PromptInputSubmit
                    status={running ? 'streaming' : 'ready'}
                    onStop={() => void sessionRef.current?.abort()}
                    disabled={!ready || (!input.trim() && !running)}
                  />
                </PromptInputFooter>
              </div>
            </PromptInput>
          </footer>
        </div>

        {/* Kolom kanan: preview + code */}
        <GasPreviewPanel
          mobileView={mobileView}
          previewTitle={previewTitle}
          previewMode={previewMode}
          setPreviewMode={setPreviewMode}
          previewHtml={previewHtml}
          previewUrl={previewUrl}
          fileTree={fileTree}
          selectedFile={selectedFile}
          setSelectedFile={setSelectedFile}
        />
      </div>
    </div>
  )
}
