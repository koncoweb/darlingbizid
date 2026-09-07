export interface ByokKeys {
  openrouter?: string
  sumopod?: string
  sumopodBaseUrl?: string
  gemini?: string
}

const STORAGE_KEY = 'bolo_byok_keys'

export function getStoredByokKeys(): ByokKeys {
  if (typeof window === 'undefined') return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    return JSON.parse(raw) as ByokKeys
  } catch (err) {
    console.error('Gagal membaca kunci BYOK dari localStorage:', err)
    return {}
  }
}

export function saveByokKeys(keys: ByokKeys): void {
  if (typeof window === 'undefined') return
  try {
    const existing = getStoredByokKeys()
    const merged: ByokKeys = {
      ...existing,
      ...keys,
    }
    ;(Object.keys(merged) as (keyof ByokKeys)[]).forEach((k) => {
      if (!merged[k]?.trim()) {
        delete merged[k]
      }
    })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    window.dispatchEvent(new CustomEvent('bolo:byok-updated', { detail: merged }))
  } catch (err) {
    console.error('Gagal menyimpan kunci BYOK ke localStorage:', err)
  }
}

export function clearByokKey(provider: 'openrouter' | 'sumopod' | 'gemini'): void {
  if (typeof window === 'undefined') return
  try {
    const current = getStoredByokKeys()
    if (provider === 'sumopod') {
      delete current.sumopod
      delete current.sumopodBaseUrl
    } else {
      delete current[provider]
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
    window.dispatchEvent(new CustomEvent('bolo:byok-updated', { detail: current }))
  } catch (err) {
    console.error(`Gagal menghapus kunci BYOK ${provider}:`, err)
  }
}

export function hasByokKey(provider: 'openrouter' | 'sumopod' | 'gemini'): boolean {
  const keys = getStoredByokKeys()
  return Boolean(keys[provider]?.trim())
}

export function getByokHeaders(): Record<string, string> {
  const keys = getStoredByokKeys()
  const headers: Record<string, string> = {}

  if (keys.openrouter?.trim()) {
    headers['x-byok-openrouter'] = keys.openrouter.trim()
  }
  if (keys.sumopod?.trim()) {
    headers['x-byok-sumopod'] = keys.sumopod.trim()
  }
  if (keys.sumopodBaseUrl?.trim()) {
    headers['x-byok-sumopod-url'] = keys.sumopodBaseUrl.trim()
  }
  if (keys.gemini?.trim()) {
    headers['x-byok-gemini'] = keys.gemini.trim()
  }

  return headers
}
