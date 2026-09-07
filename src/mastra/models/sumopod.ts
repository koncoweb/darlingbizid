import 'dotenv/config'
import type { ModelWithRetries } from '@mastra/core/agent'
import type { OpenAICompatibleConfig } from '@mastra/core/llm'

const baseUrl = process.env.SUMOPOD_BASE_URL || 'https://ai.sumopod.com/v1'
const apiKey = process.env.SUMOPOD_API_KEY || ''

export function sumopodModel(modelId: string): OpenAICompatibleConfig {
  return { id: `sumopod/${modelId}`, url: baseUrl, apiKey }
}

export function sumopodFallback(modelIds: string[]): ModelWithRetries[] {
  return modelIds.map(modelId => ({ model: sumopodModel(modelId), maxRetries: 1 }))
}

export const openrouterFreeFallback: ModelWithRetries = {
  model: 'openrouter/cohere/north-mini-code:free',
  maxRetries: 2,
}

export function modelChain(modelIds: string[]): ModelWithRetries[] {
  return [...sumopodFallback(modelIds), openrouterFreeFallback]
}
