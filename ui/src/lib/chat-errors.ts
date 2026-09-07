export type ChatErrorTone = 'credit' | 'rate' | 'provider' | 'generic'

export interface ChatApiError extends Error {
  code?: string
  status?: number
}

export interface ChatErrorInfo {
  code: string
  title: string
  desc: string
  tone: ChatErrorTone
}

export async function chatFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(input, init)
  if (res.ok) return res

  let code = 'UNKNOWN'
  let message = 'Terjadi kesalahan saat memproses permintaan. Silakan coba lagi.'
  try {
    const data = (await res.clone().json()) as { error?: unknown; code?: unknown }
    if (typeof data?.error === 'string' && data.error) message = data.error
    if (typeof data?.code === 'string' && data.code) code = data.code
  } catch {
    // Bukan JSON — pakai pesan default + tebak kode dari status
  }

  if (code === 'UNKNOWN') {
    if (res.status === 402) code = 'INSUFFICIENT_CREDIT'
    else if (res.status === 429) code = 'RATE_LIMITED'
    else if (res.status >= 500) code = 'PROVIDER_UNAVAILABLE'
    else if (res.status === 404) code = 'NOT_FOUND'
  }

  const err = new Error(message) as ChatApiError
  err.code = code
  err.status = res.status
  throw err
}

export function getChatErrorInfo(error: unknown): ChatErrorInfo {
  const code =
    (error as { code?: unknown })?.code !== undefined &&
    typeof (error as { code?: unknown }).code === 'string'
      ? ((error as { code: string }).code as string)
      : 'UNKNOWN'
  const fallback = error instanceof Error ? error.message : ''

  switch (code) {
    case 'INSUFFICIENT_CREDIT':
      return {
        code,
        title: 'Kredit AI habis',
        desc:
          fallback ||
          'Penyedia model menolak permintaan karena kuota/kredit tidak mencukupi.',
        tone: 'credit',
      }
    case 'RATE_LIMITED':
      return {
        code,
        title: 'Terlalu banyak permintaan',
        desc: fallback || 'Provider AI membatasi laju permintaan. Tunggu sebentar.',
        tone: 'rate',
      }
    case 'PROVIDER_UNAVAILABLE':
      return {
        code,
        title: 'Provider AI tidak dapat dijangkau',
        desc: fallback || 'Provider AI sedang sibuk atau koneksi terputus.',
        tone: 'provider',
      }
    case 'MODEL_NOT_FOUND':
      return {
        code,
        title: 'Model tidak valid',
        desc: fallback || 'Model yang dipilih tidak tersedia. Coba model lain.',
        tone: 'generic',
      }
    default:
      return {
        code,
        title: 'Terjadi kesalahan',
        desc: fallback || 'Gagal memproses permintaan. Silakan coba lagi.',
        tone: 'generic',
      }
  }
}
