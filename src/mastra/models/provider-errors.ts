export type ProviderErrorCode =
  | 'INSUFFICIENT_CREDIT'
  | 'RATE_LIMITED'
  | 'PROVIDER_AUTH'
  | 'MODEL_NOT_FOUND'
  | 'PROVIDER_UNAVAILABLE'
  | 'NOT_FOUND'
  | 'INTERNAL'

export interface ClassifiedError {
  code: ProviderErrorCode
  status: 400 | 402 | 404 | 429 | 500 | 503
  message: string
}

function errorStatus(err: unknown): number | null {
  const candidates = [
    (err as { status?: unknown })?.status,
    (err as { statusCode?: unknown })?.statusCode,
    (err as { response?: { status?: unknown } })?.response?.status,
  ]
  for (const c of candidates) {
    if (typeof c === 'number' && Number.isFinite(c)) return c
  }
  return null
}

export function classifyProviderError(err: unknown): ClassifiedError {
  const raw = err instanceof Error ? `${err.name}: ${err.message}` : String(err)
  const text = raw.toLowerCase()
  const status = errorStatus(err)

  const has = (...patterns: RegExp[]) => patterns.some((p) => p.test(text))

  if (
    status === 402 ||
    has(
      /insufficient/,
      /out of credit/,
      /credit.*(exhausted|habis|kosong|depleted)/,
      /quota.*exceeded/,
      /exceed.*quota/,
      /billing/,
      /payment required/,
    )
  ) {
    return {
      code: 'INSUFFICIENT_CREDIT',
      status: 402,
      message:
        'Kredit AI habis. Penyedia model menolak permintaan karena kuota/kredit tidak mencukupi. Isi ulang kredit provider (atau tunggu reset kuota), lalu coba lagi.',
    }
  }

  if (status === 429 || has(/rate.?limit/, /too many requests/)) {
    return {
      code: 'RATE_LIMITED',
      status: 429,
      message:
        'Terlalu banyak permintaan ke provider AI. Tunggu beberapa saat, lalu coba lagi.',
    }
  }

  if (status === 401 || has(/unauthorized/, /invalid api key/, /invalid_api_key/)) {
    return {
      code: 'PROVIDER_AUTH',
      status: 500,
      message:
        'Konfigurasi AI bermasalah (otorisasi provider ditolak). Hubungi pengelola aplikasi.',
    }
  }

  if (has(/model.*not.?found/, /does not exist/, /model.*not supported/)) {
    return {
      code: 'MODEL_NOT_FOUND',
      status: 400,
      message: `Model tidak valid: ${err instanceof Error ? err.message : raw}`,
    }
  }

  if (
    (status !== null && status >= 500) ||
    has(
      /overloaded/,
      /service unavailable/,
      /bad gateway/,
      /gateway timeout/,
      /timed out/,
      /timeout/,
      /fetch failed/,
      /econn\w*/,
      /socket hang up/,
    )
  ) {
    return {
      code: 'PROVIDER_UNAVAILABLE',
      status: 503,
      message:
        'Provider AI sedang sibuk atau tidak dapat dijangkau. Tunggu sebentar, lalu coba lagi.',
    }
  }

  return {
    code: 'INTERNAL',
    status: 500,
    message: 'Gagal memproses permintaan. Silakan coba lagi.',
  }
}
