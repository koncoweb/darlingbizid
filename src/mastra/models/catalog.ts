import type { OpenAICompatibleConfig } from '@mastra/core/llm'
import { sumopodModel } from './sumopod.ts'

export type ModelTier = 'standard' | 'extra' | 'super'

export interface ModelEntry {
  id: string
  label: string
  tier: ModelTier
  provider: 'sumopod' | 'openrouter'
}

export const MODEL_TIERS: { tier: ModelTier; label: string }[] = [
  { tier: 'standard', label: 'Standard' },
  { tier: 'extra', label: 'Extra' },
  { tier: 'super', label: 'Super' },
]

export const MODEL_CATALOG: ModelEntry[] = [
  { id: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', tier: 'standard', provider: 'sumopod' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini', tier: 'standard', provider: 'sumopod' },
  { id: 'gpt-5-nano', label: 'GPT-5 Nano', tier: 'standard', provider: 'sumopod' },
  { id: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', tier: 'extra', provider: 'sumopod' },
  {
    id: 'openrouter/cohere/north-mini-code:free',
    label: 'Cohere North Mini (OpenRouter)',
    tier: 'super',
    provider: 'openrouter',
  },
]

export function resolveModelConfig(modelId: string): OpenAICompatibleConfig | string {
  const entry = MODEL_CATALOG.find((m) => m.id === modelId)
  if (!entry) {
    throw new Error(`Model "${modelId}" tidak ditemukan di katalog`)
  }
  if (entry.provider === 'openrouter') {
    return entry.id
  }
  return sumopodModel(entry.id)
}
