import { useState, useEffect } from 'react'
import {
  XIcon,
  KeyIcon,
  CheckIcon,
  Trash2Icon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  ShieldCheckIcon,
  InfoIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  getStoredByokKeys,
  saveByokKeys,
  clearByokKey,
  type ByokKeys,
} from '@/lib/byok'
import { toast } from './Toaster'

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [keys, setKeys] = useState<ByokKeys>({})
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (isOpen) {
      setKeys(getStoredByokKeys())
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleSave = () => {
    saveByokKeys(keys)
    toast('Kunci API BYOK berhasil disimpan!')
    onClose()
  }

  const handleClear = (provider: 'openrouter' | 'sumopod' | 'gemini') => {
    clearByokKey(provider)
    setKeys(getStoredByokKeys())
    toast(`Kunci ${provider} dihapus`)
  }

  const toggleShow = (id: string) => {
    setShowKeys((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-stone-200/80 bg-white p-6 shadow-atelier-modal transition-all dark:border-border dark:bg-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
      >
        <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-border/60">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-2xl bg-stone-100 text-stone-800 dark:bg-muted dark:text-foreground">
              <KeyIcon className="size-4" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-base font-bold text-stone-950 dark:text-foreground"
              >
                Pengaturan API Key (BYOK)
              </h2>
              <p className="text-xs text-stone-500 dark:text-muted-foreground">
                Gunakan API key Anda sendiri tanpa batasan kuota bawaan
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Tutup pengaturan"
            className="rounded-xl hover:bg-stone-100 dark:hover:bg-muted"
          >
            <XIcon className="size-4" />
          </Button>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50/80 p-3 text-[11px] leading-relaxed text-amber-900 border border-amber-200/60 dark:bg-amber-950/20 dark:border-amber-800/40 dark:text-amber-300">
          <ShieldCheckIcon className="size-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
          <div>
            <strong>Privasi & Keamanan:</strong> Kunci disimpan secara lokal di browser Anda (<code className="font-mono text-[10px] bg-amber-100/60 dark:bg-amber-900/40 px-1 py-0.5 rounded">localStorage</code>) dan tidak pernah disimpan di database server kami. Kunci dikirim per request langsung ke model pilihan Anda.
          </div>
        </div>

        <div className="mt-4 space-y-4 max-h-[60vh] overflow-y-auto pr-1 no-scrollbar">
          {/* Google Gemini Card */}
          <div className="rounded-2xl border border-stone-200/70 bg-stone-50/60 p-4 dark:border-border/60 dark:bg-muted/30">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-900 dark:text-foreground">
                  Google Gemini (AI Studio)
                </span>
                <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[9px] font-bold text-sky-800 dark:bg-sky-950/50 dark:text-sky-300">
                  Rekomendasi
                </span>
              </div>
              <a
                href="https://aistudio.google.com/app/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-stone-900 dark:text-muted-foreground dark:hover:text-foreground underline underline-offset-2"
              >
                Dapatkan API Key <ExternalLinkIcon className="size-3" />
              </a>
            </div>
            <div className="relative flex items-center">
              <input
                type={showKeys['gemini'] ? 'text' : 'password'}
                value={keys.gemini || ''}
                onChange={(e) => setKeys({ ...keys, gemini: e.target.value })}
                placeholder="AIzaSy..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 pr-16 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400 dark:border-border dark:bg-background dark:text-foreground"
              />
              <div className="absolute right-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleShow('gemini')}
                  className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-foreground"
                  title={showKeys['gemini'] ? 'Sembunyikan' : 'Tampilkan'}
                >
                  {showKeys['gemini'] ? (
                    <EyeOffIcon className="size-3.5" />
                  ) : (
                    <EyeIcon className="size-3.5" />
                  )}
                </button>
                {keys.gemini && (
                  <button
                    type="button"
                    onClick={() => handleClear('gemini')}
                    className="p-1 text-red-500 hover:text-red-700"
                    title="Hapus kunci"
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-[10px] text-stone-500 dark:text-muted-foreground">
              Mendukung model Gemini 2.5 Flash dan Gemini 2.5 Pro langsung dari Google AI Studio.
            </p>
          </div>

          {/* OpenRouter Card */}
          <div className="rounded-2xl border border-stone-200/70 bg-stone-50/60 p-4 dark:border-border/60 dark:bg-muted/30">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-900 dark:text-foreground">
                  OpenRouter
                </span>
                <span className="rounded bg-stone-200/70 px-1.5 py-0.5 text-[9px] font-bold text-stone-700 dark:bg-muted dark:text-muted-foreground">
                  Multi-provider
                </span>
              </div>
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-stone-900 dark:text-muted-foreground dark:hover:text-foreground underline underline-offset-2"
              >
                Dapatkan API Key <ExternalLinkIcon className="size-3" />
              </a>
            </div>
            <div className="relative flex items-center">
              <input
                type={showKeys['openrouter'] ? 'text' : 'password'}
                value={keys.openrouter || ''}
                onChange={(e) => setKeys({ ...keys, openrouter: e.target.value })}
                placeholder="sk-or-v1-..."
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 pr-16 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400 dark:border-border dark:bg-background dark:text-foreground"
              />
              <div className="absolute right-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => toggleShow('openrouter')}
                  className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-foreground"
                  title={showKeys['openrouter'] ? 'Sembunyikan' : 'Tampilkan'}
                >
                  {showKeys['openrouter'] ? (
                    <EyeOffIcon className="size-3.5" />
                  ) : (
                    <EyeIcon className="size-3.5" />
                  )}
                </button>
                {keys.openrouter && (
                  <button
                    type="button"
                    onClick={() => handleClear('openrouter')}
                    className="p-1 text-red-500 hover:text-red-700"
                    title="Hapus kunci"
                  >
                    <Trash2Icon className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
            <p className="mt-1 text-[10px] text-stone-500 dark:text-muted-foreground">
              Akses ke ratusan model via OpenRouter dengan satu API key.
            </p>
          </div>

          {/* Sumopod Card */}
          <div className="rounded-2xl border border-stone-200/70 bg-stone-50/60 p-4 dark:border-border/60 dark:bg-muted/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-stone-900 dark:text-foreground">
                Sumopod / OpenAI Compatible Custom
              </span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                Default bawaan
              </span>
            </div>
            <div className="space-y-2">
              <div className="relative flex items-center">
                <input
                  type={showKeys['sumopod'] ? 'text' : 'password'}
                  value={keys.sumopod || ''}
                  onChange={(e) => setKeys({ ...keys, sumopod: e.target.value })}
                  placeholder="Kunci API Sumopod kustom (opsional)"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 pr-16 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400 dark:border-border dark:bg-background dark:text-foreground"
                />
                <div className="absolute right-2 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => toggleShow('sumopod')}
                    className="p-1 text-stone-400 hover:text-stone-600 dark:hover:text-foreground"
                    title={showKeys['sumopod'] ? 'Sembunyikan' : 'Tampilkan'}
                  >
                    {showKeys['sumopod'] ? (
                      <EyeOffIcon className="size-3.5" />
                    ) : (
                      <EyeIcon className="size-3.5" />
                    )}
                  </button>
                  {keys.sumopod && (
                    <button
                      type="button"
                      onClick={() => handleClear('sumopod')}
                      className="p-1 text-red-500 hover:text-red-700"
                      title="Hapus kunci"
                    >
                      <Trash2Icon className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={keys.sumopodBaseUrl || ''}
                onChange={(e) => setKeys({ ...keys, sumopodBaseUrl: e.target.value })}
                placeholder="URL Basis kustom (opsional, misal: https://ai.sumopod.com/v1)"
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-1 focus:ring-stone-400 dark:border-border dark:bg-background dark:text-foreground"
              />
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-[10px] text-stone-500 dark:text-muted-foreground">
              <InfoIcon className="size-3 text-stone-400" />
              Biarkan kosong jika ingin memakai akun / kuota default yang disediakan sistem.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 pt-4 border-t border-stone-100 dark:border-border/60">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="rounded-xl border-stone-200 text-xs dark:border-border"
          >
            Batal
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            className="rounded-xl bg-stone-900 text-stone-50 text-xs hover:bg-stone-800 dark:bg-primary dark:text-primary-foreground"
          >
            <CheckIcon className="size-3.5 mr-1" />
            Simpan Kunci
          </Button>
        </div>
      </div>
    </div>
  )
}
