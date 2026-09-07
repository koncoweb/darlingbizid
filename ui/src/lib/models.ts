export type ModelTier = 'standard' | 'extra' | 'super'
export type ModelProvider = 'sumopod' | 'openrouter' | 'google'

export interface ModelEntry {
  id: string
  label: string
  tier: ModelTier
  provider?: ModelProvider
  badge?: string
}

export const DEFAULT_MODEL = 'default'

export const MODEL_TIERS: { tier: ModelTier; label: string }[] = [
  { tier: 'standard', label: 'Standard' },
  { tier: 'extra', label: 'Extra' },
  { tier: 'super', label: 'Super' },
]

export const MODEL_CATALOG: ModelEntry[] = [
  { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', tier: 'standard', provider: 'sumopod' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', tier: 'standard', provider: 'sumopod' },
  { id: 'gpt-5-nano', label: 'GPT-5 Nano', tier: 'standard', provider: 'sumopod' },
  {
    id: 'google/gemini-2.5-flash',
    label: 'Gemini 2.5 Flash',
    tier: 'standard',
    provider: 'google',
    badge: 'Google',
  },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', tier: 'extra', provider: 'sumopod' },
  {
    id: 'google/gemini-2.5-pro',
    label: 'Gemini 2.5 Pro',
    tier: 'extra',
    provider: 'google',
    badge: 'Google',
  },
  {
    id: 'openrouter/cohere/north-mini-code:free',
    label: 'Cohere North Mini (OpenRouter)',
    tier: 'super',
    provider: 'openrouter',
    badge: 'Free',
  },
]

export function modelLabel(id: string): string {
  if (id === DEFAULT_MODEL) return 'Default'
  return MODEL_CATALOG.find((m) => m.id === id)?.label ?? id
}
