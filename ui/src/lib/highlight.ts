import hljs from 'highlight.js/lib/core'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import css from 'highlight.js/lib/languages/css'
import json from 'highlight.js/lib/languages/json'
import bash from 'highlight.js/lib/languages/bash'
import markdown from 'highlight.js/lib/languages/markdown'
import python from 'highlight.js/lib/languages/python'
import sql from 'highlight.js/lib/languages/sql'
import yaml from 'highlight.js/lib/languages/yaml'
import diff from 'highlight.js/lib/languages/diff'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const LANGUAGES: Record<string, any> = {
  javascript,
  typescript,
  xml,
  css,
  json,
  bash,
  markdown,
  python,
  sql,
  yaml,
  diff,
}

let registered = false

function ensureRegistered(): void {
  if (registered) return
  for (const [name, grammar] of Object.entries(LANGUAGES)) {
    hljs.registerLanguage(name, grammar as never)
  }
  registered = true
}

export function isSupportedLanguage(language?: string): boolean {
  if (!language) return false
  const lang = language.trim().toLowerCase()
  return Boolean(hljs.getLanguage(lang))
}

export function highlightCode(code: string, language?: string): string {
  ensureRegistered()
  const lang = (language || '').trim().toLowerCase()
  if (lang && hljs.getLanguage(lang)) {
    try {
      return hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
    } catch {
      // fallback jika gagal parse
    }
  }
  return hljs.highlightAuto(code).value
}
