import React, { useState } from 'react'
import { CheckIcon, ChevronDownIcon, CopyIcon } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkBreaks from 'remark-breaks'
import 'highlight.js/styles/github-dark.css'
import { cn } from '@/lib/utils'
import { highlightCode, isSupportedLanguage } from '@/lib/highlight'
import { toast } from './Toaster'

const LANG_RE = /language-([\w-]+)/
const COLLAPSE_LINES = 25
const COLLAPSE_CHARS = 1500

function codeText(children: React.ReactNode): string {
  const raw = Array.isArray(children) ? children.join('') : String(children ?? '')
  return raw.replace(/\n$/, '')
}

function CodeBlock({ lang, text }: { lang: string; text: string }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const lines = text.split('\n').length
  const supported = isSupportedLanguage(lang)

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      toast('Kode tersalin ke clipboard')
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard tidak tersedia
    }
  }

  return (
    <div className="shadow-atelier overflow-hidden rounded-2xl border border-stone-200/80 bg-[#0d1117] dark:border-border">
      <div className="flex w-full items-center gap-2 px-3 py-2 text-xs">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-[#e6edf3]/80 transition-colors hover:text-[#e6edf3]"
        >
          <ChevronDownIcon
            className={cn('size-3.5 shrink-0 transition-transform', open && 'rotate-180')}
          />
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono font-semibold text-[#e6edf3]">
            {lang}
          </span>
          <span className="truncate text-[#e6edf3]/60">{lines} baris — klik untuk {open ? 'menyembunyikan' : 'menampilkan'}</span>
        </button>
        <button
          type="button"
          onClick={copy}
          aria-label={copied ? 'Tersalin' : 'Salin kode'}
          title={copied ? 'Tersalin' : 'Salin kode'}
          className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-[#e6edf3]/60 transition-colors hover:bg-white/10 hover:text-[#e6edf3]"
        >
          {copied ? (
            <CheckIcon className="size-3.5 text-emerald-400" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </button>
      </div>
      {open &&
        (supported ? (
          <pre className="m-0 overflow-x-auto border-t border-white/10 p-3.5 text-[0.85rem] leading-relaxed">
            <code
              className={cn('hljs', `language-${lang}`)}
              dangerouslySetInnerHTML={{ __html: highlightCode(text, lang) }}
            />
          </pre>
        ) : (
          <pre className="m-0 overflow-x-auto border-t border-white/10 p-3.5 text-[0.85rem] leading-relaxed">
            <code className="text-[#e6edf3]">{text}</code>
          </pre>
        ))}
    </div>
  )
}

export default function Markdown({
  children,
  className,
}: {
  children: string
  className?: string
}) {
  return (
    <div className={cn('markdown-body', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaks]}
        components={{
          a: ({ node: _node, ...props }) => (
            <a {...props} target="_blank" rel="noopener noreferrer" />
          ),
          code: ({ node: _node, className: codeClassName, children, ...props }) => {
            const match = LANG_RE.exec(codeClassName ?? '')
            const lang = match?.[1]
            const text = codeText(children)
            const long = text.split('\n').length > COLLAPSE_LINES || text.length > COLLAPSE_CHARS
            if (lang && long) {
              return (
                <code
                  className={cn('hljs', codeClassName)}
                  data-collapsible="true"
                  data-lang={lang}
                  {...props}
                >
                  {text}
                </code>
              )
            }
            if (lang && isSupportedLanguage(lang)) {
              return (
                <code
                  className={cn('hljs', codeClassName)}
                  dangerouslySetInnerHTML={{
                    __html: highlightCode(text, lang),
                  }}
                  {...props}
                />
              )
            }
            return (
              <code className={codeClassName} {...props}>
                {children}
              </code>
            )
          },
          pre: ({ node: _node, children, ...props }) => {
            const kids = React.Children.toArray(children)
            const first = kids.find(
              (k): k is React.ReactElement =>
                React.isValidElement(k) &&
                (k.props as { 'data-collapsible'?: string })?.['data-collapsible'] === 'true',
            )
            const data = first?.props as { 'data-lang'?: string } | undefined
            if (data?.['data-lang']) {
              const codeNode = (first?.props as { children?: React.ReactNode })?.children
              return <CodeBlock lang={data['data-lang']} text={codeText(codeNode)} />
            }
            return <pre {...props}>{children}</pre>
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
