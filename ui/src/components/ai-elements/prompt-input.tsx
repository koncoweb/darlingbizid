import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import {
  CornerDownLeftIcon,
  LoaderCircleIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react'
import type { ComponentProps, HTMLAttributes, KeyboardEventHandler } from 'react'
import { useCallback } from 'react'

export interface PromptInputMessage {
  text: string
}

export type PromptInputProps = Omit<
  HTMLAttributes<HTMLFormElement>,
  'onSubmit'
> & {
  onSubmit: (message: PromptInputMessage) => void
}

export const PromptInput = ({
  className,
  onSubmit,
  children,
  ...props
}: PromptInputProps) => {
  const handleSubmit = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const formData = new FormData(event.currentTarget)
      const text = (formData.get('message') as string) ?? ''
      onSubmit({ text })
    },
    [onSubmit],
  )

  return (
    <form
      className={cn('w-full', className)}
      onSubmit={handleSubmit}
      {...props}
    >
      {children}
    </form>
  )
}

export type PromptInputBodyProps = HTMLAttributes<HTMLDivElement>

export const PromptInputBody = ({ className, ...props }: PromptInputBodyProps) => (
  <div className={cn('contents', className)} {...props} />
)

export type PromptInputTextareaProps = ComponentProps<'textarea'>

export const PromptInputTextarea = ({
  onChange,
  onKeyDown,
  className,
  placeholder = 'Ketik pesan Anda di sini…',
  ...props
}: PromptInputTextareaProps) => {
  const handleKeyDown: KeyboardEventHandler<HTMLTextAreaElement> = useCallback(
    (e) => {
      onKeyDown?.(e)
      if (e.defaultPrevented) return

      if (e.key === 'Enter') {
        if (e.nativeEvent.isComposing) return
        if (e.shiftKey) return
        e.preventDefault()
        const { form } = e.currentTarget
        const submitButton = form?.querySelector(
          'button[type="submit"]',
        ) as HTMLButtonElement | null
        if (submitButton?.disabled) return
        form?.requestSubmit()
      }
    },
    [onKeyDown],
  )

  return (
    <textarea
      className={cn(
        'field-sizing-content max-h-48 min-h-8 w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground',
        className,
      )}
      name="message"
      onChange={onChange}
      onKeyDown={handleKeyDown}
      placeholder={placeholder}
      {...props}
    />
  )
}

export type PromptInputFooterProps = HTMLAttributes<HTMLDivElement>

export const PromptInputFooter = ({
  className,
  ...props
}: PromptInputFooterProps) => (
  <div
    className={cn('flex items-center justify-between gap-1', className)}
    {...props}
  />
)

export type PromptInputToolsProps = HTMLAttributes<HTMLDivElement>

export const PromptInputTools = ({
  className,
  ...props
}: PromptInputToolsProps) => (
  <div className={cn('flex min-w-0 items-center gap-1', className)} {...props} />
)

export type PromptInputSubmitProps = ComponentProps<typeof Button> & {
  status?: 'submitted' | 'streaming' | 'error' | 'ready'
  onStop?: () => void
}

export const PromptInputSubmit = ({
  className,
  variant = 'default',
  size = 'icon',
  status,
  onStop,
  onClick,
  children,
  ...props
}: PromptInputSubmitProps) => {
  const isGenerating = status === 'submitted' || status === 'streaming'

  let Icon = <CornerDownLeftIcon className="size-4" />
  if (status === 'submitted') {
    Icon = <LoaderCircleIcon className="size-4 animate-spin" />
  } else if (status === 'streaming') {
    Icon = <SquareIcon className="size-4" />
  } else if (status === 'error') {
    Icon = <XIcon className="size-4" />
  }

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isGenerating && onStop) {
        e.preventDefault()
        onStop()
        return
      }
      onClick?.(e)
    },
    [isGenerating, onStop, onClick],
  )

  return (
    <Button
      aria-label={isGenerating ? 'Stop' : 'Kirim pesan'}
      className={cn(
        'shadow-atelier-xs rounded-xl bg-stone-900 text-stone-50 transition-all duration-200 hover:bg-stone-800 active:scale-[0.98] dark:bg-primary dark:text-primary-foreground',
        className,
      )}
      onClick={handleClick}
      size={size}
      type={isGenerating && onStop ? 'button' : 'submit'}
      variant={variant}
      {...props}
    >
      {children ?? Icon}
    </Button>
  )
}

export type PromptInputSelectProps = ComponentProps<typeof Select>

export const PromptInputSelect = (props: PromptInputSelectProps) => (
  <Select {...props} />
)

export type PromptInputSelectTriggerProps = ComponentProps<typeof SelectTrigger>

export const PromptInputSelectTrigger = ({
  className,
  ...props
}: PromptInputSelectTriggerProps) => (
  <SelectTrigger
    className={cn(
      'h-8 rounded-xl border border-stone-200/80 bg-white px-3 text-xs font-semibold text-stone-600 shadow-none transition-colors',
      'hover:bg-stone-50 hover:text-stone-900 aria-expanded:border-stone-400 aria-expanded:text-stone-900 dark:border-border/70 dark:bg-transparent dark:text-muted-foreground dark:hover:text-foreground',
      className,
    )}
    {...props}
  />
)

export type PromptInputSelectContentProps = ComponentProps<typeof SelectContent>

export const PromptInputSelectContent = ({
  className,
  ...props
}: PromptInputSelectContentProps) => (
  <SelectContent className={cn(className)} {...props} />
)

export type PromptInputSelectGroupProps = ComponentProps<typeof SelectGroup>

export const PromptInputSelectGroup = (props: PromptInputSelectGroupProps) => (
  <SelectGroup {...props} />
)

export type PromptInputSelectLabelProps = ComponentProps<typeof SelectLabel>

export const PromptInputSelectLabel = (props: PromptInputSelectLabelProps) => (
  <SelectLabel {...props} />
)

export type PromptInputSelectItemProps = ComponentProps<typeof SelectItem>

export const PromptInputSelectItem = ({
  className,
  ...props
}: PromptInputSelectItemProps) => (
  <SelectItem className={cn(className)} {...props} />
)

export type PromptInputSelectValueProps = ComponentProps<typeof SelectValue>

export const PromptInputSelectValue = ({
  className,
  ...props
}: PromptInputSelectValueProps) => (
  <SelectValue className={cn(className)} {...props} />
)
