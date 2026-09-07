import { useChat } from '@ai-sdk/react'
import {
  DefaultChatTransport,
  isTextUIPart,
  isReasoningUIPart,
  isToolOrDynamicToolUIPart,
  isDataUIPart,
  getToolOrDynamicToolName,
} from 'ai'
import type { UIMessagePart, UIDataTypes, UITools } from 'ai'
import { Fragment, Suspense, lazy, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  BookmarkIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleIcon,
  LoaderCircleIcon,
  RefreshCcwIcon,
  ArrowLeftIcon,
  SettingsIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { AGENTS_META as AGENTS } from '@/lib/agents'
import { getByokHeaders } from '@/lib/byok'
import CopyAction from './CopyAction'
import {
  Message,
  MessageContent,
  MessageResponse,
  MessageActions,
  MessageAction,
} from './ai-elements/message'
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
  ConversationDownload,
} from './ai-elements/conversation'
import {
  Reasoning,
  ReasoningTrigger,
  ReasoningContent,
} from './ai-elements/reasoning'
import { Suggestions, Suggestion } from './ai-elements/suggestion'
import {
  Plan,
  PlanHeader,
  PlanTitle,
  PlanDescription,
  PlanTrigger,
  PlanContent,
} from './ai-elements/plan'
import { Task, TaskTrigger, TaskContent, TaskItem } from './ai-elements/task'
import {
  Checkpoint,
  CheckpointIcon,
  CheckpointTrigger,
} from './ai-elements/checkpoint'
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
} from './ai-elements/prompt-input'
import { MODEL_TIERS, MODEL_CATALOG, DEFAULT_MODEL, modelLabel } from '@/lib/models'
import { chatFetch } from '@/lib/chat-errors'
import ThemeToggle from './ThemeToggle'
import { toast } from './Toaster'
import ChatErrorCard from './ChatErrorCard'
import ToolRenderer from './tools/ToolRenderer'
import SpreadsheetBuilderCard from './tools/SpreadsheetBuilderCard'
import type { ToolPart } from './tools/ToolCardShell'

const GasControllerChat = lazy(() => import('./GasControllerChat'))

const SUGGESTIONS = [
  'Jelaskan apa itu Rust dan keunggulannya?',
  'Hitung 15% dari 450.000',
  'Jam berapa sekarang di Jakarta?',
  'Apa saja tools yang bisa kamu gunakan?',
]

const AUTO_CHECKPOINT_EVERY = 6

const TOOL_LABELS: Record<string, string> = {
  calculator: 'Menghitung',
  calculatorTool: 'Menghitung',
  datetime: 'Mengambil waktu',
  datetimeTool: 'Mengambil waktu',
  'create-spreadsheet': 'Menyusun spreadsheet',
  spreadsheetBuilderTool: 'Menyusun spreadsheet',
  'preview-spreadsheet': 'Membuat pratinjau',
  spreadsheetPreviewTool: 'Membuat pratinjau',
  'export-excel': 'Mengekspor Excel',
  excelExportTool: 'Mengekspor Excel',
  'excel-functions': 'Memproses formula',
  excelFunctionTool: 'Memproses formula',
  'preview-gas-app': 'Membuat pratinjau aplikasi',
  gasPreviewTool: 'Membuat pratinjau aplikasi',
  'validate-gas-code': 'Memvalidasi kode',
  gasValidateTool: 'Memvalidasi kode',
  'build-gas-bundle': 'Membuat bundle deploy',
  gasBundleTool: 'Membuat bundle deploy',
}

type ProgressStatus = 'complete' | 'active' | 'pending'

type ProgressStep = {
  id: string
  label: string
  description?: string
  status: ProgressStatus
}

function buildProgressSteps(
  status: 'submitted' | 'streaming' | 'ready' | 'error',
  parts?: UIMessagePart<UIDataTypes, UITools>[],
): ProgressStep[] {
  if (status === 'submitted' || !parts || parts.length === 0) {
    return [{ id: 'start', label: 'Menerima permintaan', status: 'active' }]
  }

  const toolSteps: ProgressStep[] = []
  let builderCount = 0
  let builderRunning = false

  for (const part of parts) {
    if (!isToolOrDynamicToolUIPart(part)) continue
    const name = getToolOrDynamicToolName(part)
    if (name === 'create-spreadsheet' || name === 'spreadsheetBuilderTool') {
      builderCount += 1
      if (part.state !== 'output-available') builderRunning = true
      continue
    }
    toolSteps.push({
      id: `${name}-${toolSteps.length}`,
      label: TOOL_LABELS[name] ?? name,
      status: part.state === 'output-available' ? 'complete' : 'active',
    })
  }

  if (builderCount > 0) {
    toolSteps.push({
      id: 'builder',
      label: 'Menyusun spreadsheet',
      description: builderCount > 1 ? `${builderCount} langkah` : undefined,
      status: builderRunning ? 'active' : 'complete',
    })
  }

  const hasText = parts.some(isTextUIPart)
  const hasReasoning = parts.some(isReasoningUIPart)

  const steps: ProgressStep[] = []
  if (hasReasoning) {
    const reasoningDone = toolSteps.length > 0 || hasText
    steps.push({
      id: 'reasoning',
      label: 'Menganalisis masalah',
      status: reasoningDone ? 'complete' : 'active',
    })
  }
  steps.push(...toolSteps)
  if (hasText) {
    steps.push({ id: 'answer', label: 'Menyusun jawaban', status: 'active' })
  } else if (steps.length > 0) {
    steps.push({ id: 'answer', label: 'Menyusun jawaban', status: 'pending' })
  }

  return steps
}

const StepActiveIcon = ({ className }: { className?: string }) => (
  <LoaderCircleIcon className={cn('animate-spin text-primary', className)} />
)
const StepCompleteIcon = ({ className }: { className?: string }) => (
  <CheckIcon className={cn('text-emerald-500', className)} />
)
const StepPendingIcon = ({ className }: { className?: string }) => (
  <CircleIcon className={cn('text-muted-foreground/50', className)} />
)

function stepIcon(status: ProgressStatus) {
  if (status === 'active') return StepActiveIcon
  if (status === 'complete') return StepCompleteIcon
  return StepPendingIcon
}

function ProgressIndicator({ steps }: { steps: ProgressStep[] }) {
  return (
    <Plan isStreaming defaultOpen className="w-full gap-4">
      <PlanHeader className="block space-y-2">
        <div className="flex items-start justify-between gap-2">
          <PlanTitle>Rencana eksekusi</PlanTitle>
          <PlanTrigger />
        </div>
        <PlanDescription>
          <span className="inline-flex items-center gap-2">
            <LoaderCircleIcon className="size-3.5 animate-spin" />
            Mengerjakan…
          </span>
        </PlanDescription>
      </PlanHeader>
      <PlanContent className="space-y-2">
        {steps.map((step) => {
          const Icon = stepIcon(step.status)
          return (
            <Task key={step.id} defaultOpen={step.status === 'active'}>
              <TaskTrigger title={step.label}>
                <div className="flex w-full cursor-pointer items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
                  <Icon className="size-4 shrink-0" />
                  <p className="text-sm">{step.label}</p>
                  {step.description && (
                    <span className="text-xs text-muted-foreground">
                      {step.description}
                    </span>
                  )}
                  <ChevronDownIcon className="ml-auto size-4 transition-transform group-data-[state=open]:rotate-180" />
                </div>
              </TaskTrigger>
              {step.description && (
                <TaskContent>
                  <TaskItem>{step.description}</TaskItem>
                </TaskContent>
              )}
            </Task>
          )
        })}
      </PlanContent>
    </Plan>
  )
}

function isSpreadsheetBuilderPart(
  part: UIMessagePart<UIDataTypes, UITools>,
): part is ToolPart {
  return (
    isToolOrDynamicToolUIPart(part) &&
    (getToolOrDynamicToolName(part) === 'create-spreadsheet' ||
      getToolOrDynamicToolName(part) === 'spreadsheetBuilderTool')
  )
}

function renderMessageParts(
  parts: UIMessagePart<UIDataTypes, UITools>[],
  isUser: boolean,
  streaming: boolean,
): ReactNode[] {
  const nodes: ReactNode[] = []
  let builderParts: ToolPart[] = []

  const reasoningParts = parts.filter(isReasoningUIPart)
  const reasoningText = reasoningParts.map((p) => p.text).join('\n\n')
  const hasReasoning = reasoningParts.length > 0
  const lastPart = parts[parts.length - 1]
  const isReasoningStreaming =
    streaming && lastPart?.type === 'reasoning'

  if (hasReasoning && !isUser) {
    nodes.push(
      <Reasoning key="reasoning" isStreaming={isReasoningStreaming}>
        <ReasoningTrigger />
        <ReasoningContent>{reasoningText}</ReasoningContent>
      </Reasoning>,
    )
  }

  const flushBuilder = () => {
    if (builderParts.length > 0) {
      nodes.push(
        <SpreadsheetBuilderCard
          key={`ss-${nodes.length}`}
          parts={builderParts}
          streaming={streaming}
        />,
      )
      builderParts = []
    }
  }

  parts.forEach((part, index) => {
    if (isSpreadsheetBuilderPart(part)) {
      builderParts.push(part)
      return
    }

    flushBuilder()

    if (isReasoningUIPart(part)) {
      return
    } else if (isTextUIPart(part)) {
      nodes.push(
        isUser ? (
          <p key={index} className="whitespace-pre-wrap text-sm">
            {part.text}
          </p>
        ) : (
          <MessageResponse key={index}>{part.text}</MessageResponse>
        ),
      )
    } else if (isToolOrDynamicToolUIPart(part)) {
      nodes.push(<ToolRenderer key={index} part={part} />)
    } else if (isDataUIPart(part)) {
      // Handle workflow data parts
      if (part.type === 'data-workflow') {
        const data = part.data as {
          name: string
          status: string
          steps: Record<string, { name: string; status: string; output?: unknown }>
        }
        nodes.push(
          <div key={index} className="shadow-atelier rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-border dark:bg-card">
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono text-xs font-bold">{data.name}</span>
              <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold tracking-wider uppercase ${data.status === 'running' ? 'bg-amber-100 text-amber-800' :
                  data.status === 'success' ? 'bg-emerald-100 text-emerald-800' :
                    data.status === 'failed' ? 'bg-red-100 text-red-800' :
                      'bg-stone-100 text-stone-600'
                }`}>{data.status}</span>
            </div>
            {Object.entries(data.steps).map(([stepId, step]) => (
              <div key={stepId} className="ml-2 mt-1 text-sm">
                <span className="font-medium">{step.name}</span>
                <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${step.status === 'running' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                    step.status === 'success' ? 'bg-emerald-100 text-emerald-800' :
                      step.status === 'failed' ? 'bg-red-100 text-red-800' :
                        'bg-stone-100 text-stone-600'
                  }`}>{step.status}</span>
                {step.output != null && (
                  <pre className="mt-1 ml-4 text-xs text-muted-foreground overflow-x-auto">
                    {JSON.stringify(step.output, null, 2)}
                  </pre>
                )}
              </div>
            ))}
          </div>
        )
      } else if (part.type === 'data-workflow-step') {
        const data = part.data as { step: { name: string; status: string; output?: unknown } }
        nodes.push(
          <div key={index} className="ml-2 mt-1 text-sm border-l-2 border-stone-300 pl-3 dark:border-border">
            <span className="font-medium">{data.step.name}</span>
            <span className={`ml-2 px-1.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${data.step.status === 'running' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                data.step.status === 'success' ? 'bg-emerald-100 text-emerald-800' :
                  data.step.status === 'failed' ? 'bg-red-100 text-red-800' :
                    'bg-stone-100 text-stone-600'
              }`}>{data.step.status}</span>
            {data.step.output != null && (
              <pre className="mt-1 ml-4 text-xs text-muted-foreground overflow-x-auto">
                {JSON.stringify(data.step.output, null, 2)}
              </pre>
            )}
          </div>
        )
      } else {
        nodes.push(
          <div
            key={index}
            className="shadow-atelier-xs overflow-hidden rounded-2xl border border-stone-200/80 bg-white dark:border-border dark:bg-card"
          >
            <div className="border-b border-stone-200/60 px-3 py-2 font-mono text-xs font-bold dark:border-border">
              {part.type}
            </div>
            <pre className="overflow-x-auto p-3 text-xs text-muted-foreground">
              {JSON.stringify(part.data, null, 2)}
            </pre>
          </div>,
        )
      }
    }
  })

  flushBuilder()
  return nodes
}

export default function ChatWindow({
  initialAgentId,
  onBackHome,
  onOpenSettings,
}: {
  initialAgentId?: string
  onBackHome?: () => void
  onOpenSettings?: () => void
}) {
  const [agentId, setAgentId] = useState(
    initialAgentId ?? 'customer-service-agent',
  )

  useEffect(() => {
    if (initialAgentId) setAgentId(initialAgentId)
  }, [initialAgentId])

  const { messages, sendMessage, status, error, setMessages, regenerate, stop } =
    useChat({
      id: agentId,
      transport: new DefaultChatTransport({
        api:
          agentId === 'gas-controller'
            ? '/gas-controller/chat'
            : `/chat/${agentId}`,
        fetch: chatFetch,
        prepareSendMessagesRequest({ messages, id }) {
          return {
            headers: getByokHeaders(),
            body: {
              messages: [messages[messages.length - 1]],
              model: modelId,
              threadId: `thread-${agentId}-${Date.now()}`,
              resourceId: `user-${agentId}`,
            },
          }
        },
      }),
    })

  const [inputValue, setInputValue] = useState('')
  const [checkpoints, setCheckpoints] = useState<number[]>([])
  const [modelId, setModelId] = useState<string>(DEFAULT_MODEL)
  const isStreaming = status === 'streaming'
  const isSubmitting = status === 'submitted'
  const isLoading = isStreaming || isSubmitting

  const lastMessage = messages[messages.length - 1]
  const lastMessageParts = lastMessage?.parts

  const hasWork = useMemo(
    () =>
      !!lastMessageParts?.some(
        (part) => isToolOrDynamicToolUIPart(part) || isReasoningUIPart(part),
      ),
    [lastMessageParts],
  )

  const showProgress = isSubmitting || (isStreaming && hasWork)

  const showEmptyResponse = useMemo(() => {
    if (status !== 'ready' || error || !lastMessage || lastMessage.role !== 'assistant') {
      return false
    }
    const hasContent = (lastMessage.parts ?? []).some(
      (part) =>
        (isTextUIPart(part) && part.text.trim().length > 0) ||
        isToolOrDynamicToolUIPart(part) ||
        isDataUIPart(part),
    )
    return !hasContent
  }, [status, error, lastMessage])

  const steps = useMemo(
    () => buildProgressSteps(status, lastMessageParts),
    [status, lastMessageParts],
  )

  const submitText = (text: string) => {
    if (text && !isLoading) {
      sendMessage(
        { text },
        {
          body: { model: modelId },
          headers: getByokHeaders(),
        },
      )
      setInputValue('')
    }
  }

  const handlePromptSubmit = ({ text }: { text: string }) => {
    submitText(text.trim())
  }

  const switchAgent = (newAgentId: string) => {
    if (newAgentId !== agentId) {
      setAgentId(newAgentId)
    }
  }

  const createCheckpoint = () => {
    if (messages.length === 0) return
    const idx = messages.length - 1
    setCheckpoints((prev) => (prev.includes(idx) ? prev : [...prev, idx]))
    toast('Titik percakapan disimpan')
  }

  const restoreCheckpoint = (index: number) => {
    setMessages(messages.slice(0, index + 1))
    setCheckpoints((prev) => prev.filter((cp) => cp < index))
  }

  useEffect(() => {
    setInputValue('')
  }, [agentId])

  useEffect(() => {
    if (messages.length === 0) setCheckpoints([])
  }, [messages.length])

  useEffect(() => {
    if (
      status === 'ready' &&
      messages.length > 0 &&
      messages.length % AUTO_CHECKPOINT_EVERY === 0
    ) {
      const idx = messages.length - 1
      setCheckpoints((prev) => (prev.includes(idx) ? prev : [...prev, idx]))
    }
  }, [status, messages.length])

  const activeAgent = AGENTS.find((a) => a.id === agentId) || AGENTS[0]
  const ActiveAgentIcon = activeAgent.icon

  if (agentId === 'gas-controller') {
    return (
      <Suspense
        fallback={
          <div className="flex h-dvh items-center justify-center gap-2 text-sm text-muted-foreground">
            <LoaderCircleIcon className="size-4 animate-spin" />
            Memuat GAS Builder…
          </div>
        }
      >
        <GasControllerChat
          onBackHome={onBackHome}
          onOpenSettings={onOpenSettings}
        />
      </Suspense>
    )
  }

  return (
    <div className="flex h-dvh flex-col bg-[#F7F6F3] text-stone-800 antialiased selection:bg-stone-800 selection:text-white dark:bg-background dark:text-foreground">
      <div className="sticky top-0 z-10">
        <header className="flex items-center gap-3 border-b border-stone-200/80 bg-white/90 px-6 py-3.5 backdrop-blur-md transition-all dark:border-border/70 dark:bg-card/85">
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
            <ActiveAgentIcon className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="flex min-w-0 items-center gap-2 truncate text-base font-bold tracking-[-0.02em] text-stone-950 dark:text-foreground">
              <span className="truncate">{activeAgent.label}</span>
              <span
                title={`Model aktif: ${modelLabel(modelId)}`}
                className="shrink-0 rounded-full border border-stone-200/70 bg-stone-100 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-stone-600 uppercase dark:border-primary/20 dark:bg-primary/10 dark:text-primary"
              >
                {modelLabel(modelId)}
              </span>
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] leading-none text-stone-400 dark:text-muted-foreground">
              <span
                className={`inline-block size-2 rounded-full ${isLoading
                    ? 'animate-pulse bg-amber-400'
                    : 'bg-emerald-500'
                  }`}
              />
              {isLoading ? 'Sedang berpikir…' : activeAgent.desc}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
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
            <ConversationDownload
              messages={messages}
              filename="percakapan.md"
              variant="ghost"
              size="icon"
              className="static rounded-xl hover:bg-stone-100 active:scale-95 dark:hover:bg-muted"
              aria-label="Unduh percakapan"
              title="Unduh percakapan (Markdown)"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={createCheckpoint}
              disabled={messages.length === 0}
              aria-label="Simpan titik percakapan"
              title="Simpan titik percakapan (checkpoint)"
              className="rounded-xl hover:bg-stone-100 active:scale-95 dark:hover:bg-muted"
            >
              <BookmarkIcon
                className={cn(
                  'size-4',
                  checkpoints.length > 0 && 'fill-current text-primary',
                )}
              />
            </Button>
          </div>
        </header>

        <nav
          aria-label="Pilih agen"
          className="border-b border-stone-200/60 bg-white/70 backdrop-blur-sm dark:border-border/60 dark:bg-card/60"
        >
          <div className="mx-auto flex w-full max-w-3xl items-center px-6 py-2">
            <div className="shadow-inner flex w-full items-center gap-1 overflow-x-auto rounded-2xl border border-stone-200/60 bg-stone-100/90 p-1 no-scrollbar dark:border-border dark:bg-muted/60">
              {AGENTS.map((a) => {
                const active = a.id === agentId
                const Icon = a.icon
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => switchAgent(a.id)}
                    disabled={isLoading}
                    aria-pressed={active}
                    title={a.desc}
                    className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs whitespace-nowrap transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${active
                        ? 'shadow-atelier-xs bg-white font-bold text-stone-950 ring-1 ring-stone-900/10 dark:bg-card dark:text-foreground'
                        : 'font-semibold text-stone-500 hover:bg-stone-200/50 hover:text-stone-900 dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground'
                      }`}
                  >
                    <Icon className="size-3.5" />
                    <span>{a.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        </nav>
      </div>

      <Conversation className="relative bg-[#F7F6F3] dark:bg-background">
        <ConversationContent className="mx-auto w-full max-w-3xl px-6 py-6">
          {messages.length === 0 && !isLoading && (
            <ConversationEmptyState
              className="h-full"
              title={activeAgent.label}
              description={activeAgent.desc}
              icon={
                <div className="shadow-atelier-xs flex size-14 items-center justify-center rounded-2xl border border-stone-200/80 bg-white text-stone-800 dark:border-border dark:bg-card dark:text-primary">
                  <ActiveAgentIcon className="size-7" />
                </div>
              }
            >
              <div className="space-y-1.5">
                <h3 className="text-base font-bold tracking-wide">{activeAgent.label}</h3>
                <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Ada yang bisa saya bantu hari ini?
                </p>
              </div>
              <div className="mt-4 w-full max-w-md">
                <Suggestions>
                  {SUGGESTIONS.map((s) => (
                    <Suggestion
                      key={s}
                      suggestion={s}
                      onClick={() => submitText(s)}
                    />
                  ))}
                </Suggestions>
              </div>
            </ConversationEmptyState>
          )}

          {messages.map((message, messageIndex) => {
            const isUser = message.role === 'user'
            const isLastMessage = messageIndex === messages.length - 1
            const streaming = isLastMessage && isStreaming
            const copyText = !isUser
              ? message.parts
                .filter(isTextUIPart)
                .map((p) => p.text)
                .join('\n')
              : ''

            return (
              <Fragment key={message.id}>
                <Message
                  from={message.role as 'system' | 'user' | 'assistant'}
                >
                  {streaming && hasWork && (
                    <ProgressIndicator steps={steps} />
                  )}
                  <MessageContent>
                    {renderMessageParts(
                      message.parts,
                      isUser,
                      streaming,
                    )}
                    {streaming && (
                      <span className="inline-block h-4 w-0.5 animate-pulse bg-primary" />
                    )}
                  </MessageContent>
                  {!isUser && !isStreaming && (copyText || isLastMessage) && (
                    <MessageActions>
                      {copyText && <CopyAction text={copyText} />}
                      {isLastMessage && (
                        <MessageAction
                          tooltip="Ulangi"
                          label="Ulangi jawaban"
                          onClick={() => regenerate({ body: { model: modelId } })}
                        >
                          <RefreshCcwIcon className="size-3.5" />
                        </MessageAction>
                      )}
                    </MessageActions>
                  )}
                </Message>
                {checkpoints.includes(messageIndex) && (
                  <Checkpoint>
                    <CheckpointIcon />
                    <CheckpointTrigger
                      tooltip="Kembali ke titik ini"
                      onClick={() => restoreCheckpoint(messageIndex)}
                    >
                      Kembali
                    </CheckpointTrigger>
                  </Checkpoint>
                )}
              </Fragment>
            )
          })}

          {showProgress && !hasWork && (
            <Message from="assistant">
              <ProgressIndicator steps={steps} />
            </Message>
          )}

          {error && (
            <ChatErrorCard
              error={error}
              onRetry={() =>
                regenerate({
                  body: { model: modelId },
                  headers: getByokHeaders(),
                })
              }
            />
          )}

          {showEmptyResponse && (
            <Message from="assistant">
              <MessageContent>
                <div className="shadow-atelier-xs rounded-2xl border border-stone-200/80 bg-white p-4 dark:border-border/70 dark:bg-card">
                  <h4 className="text-sm font-bold text-stone-900 dark:text-foreground">
                    Tidak ada respons yang diterima
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-muted-foreground">
                    Koneksi ke AI terputus di tengah jalan tanpa pesan kesalahan.
                    Periksa kuota/kredit provider, lalu coba lagi.
                  </p>
                  <div className="mt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        regenerate({
                          body: { model: modelId },
                          headers: getByokHeaders(),
                        })
                      }
                      className="shadow-atelier-xs rounded-xl border-stone-200/80 bg-white hover:bg-stone-50 active:scale-[0.98] dark:border-border/70 dark:bg-card"
                    >
                      <RefreshCcwIcon className="size-3.5" />
                      Coba lagi
                    </Button>
                  </div>
                </div>
              </MessageContent>
            </Message>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <footer className="sticky bottom-0 border-t border-stone-200/60 bg-white/70 px-6 py-4 backdrop-blur-sm dark:border-border/70 dark:bg-card/90">
        <PromptInput
          onSubmit={handlePromptSubmit}
          className="mx-auto max-w-3xl"
        >
          <div className="shadow-atelier-xs rounded-2xl border border-stone-200 bg-stone-50/80 px-4 py-3 transition-all duration-200 hover:bg-stone-50 focus-within:border-stone-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-stone-400/30 dark:border-border/70 dark:bg-background dark:focus-within:border-primary/50 dark:focus-within:ring-primary/10">
            <PromptInputTextarea
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ketik pesan… (Enter kirim, Shift+Enter baris baru)"
              disabled={isSubmitting}
            />
            <PromptInputFooter className="mt-2">
              <PromptInputTools>
                <PromptInputSelect
                  value={modelId}
                  onValueChange={setModelId}
                >
                  <PromptInputSelectTrigger aria-label="Pilih model">
                    <PromptInputSelectValue />
                  </PromptInputSelectTrigger>
                  <PromptInputSelectContent>
                    <PromptInputSelectItem value={DEFAULT_MODEL}>
                      Default
                    </PromptInputSelectItem>
                    {MODEL_TIERS.map((tier) => (
                      <PromptInputSelectGroup key={tier.tier}>
                        <PromptInputSelectLabel>
                          {tier.label}
                        </PromptInputSelectLabel>
                        {MODEL_CATALOG.filter((m) => m.tier === tier.tier).map(
                          (m) => (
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
                          ),
                        )}
                      </PromptInputSelectGroup>
                    ))}
                  </PromptInputSelectContent>
                </PromptInputSelect>
              </PromptInputTools>
              <PromptInputSubmit
                status={status}
                onStop={stop}
                disabled={!inputValue.trim() && status === 'ready'}
              />
            </PromptInputFooter>
          </div>
        </PromptInput>
      </footer>
    </div>
  )
}
