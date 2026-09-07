import type { ReactNode } from 'react'
import {
  ArrowRightIcon,
  BotIcon,
  ClockIcon,
  GlobeIcon,
  ShieldCheckIcon,
  TrendingUpIcon,
  ZapIcon,
  SettingsIcon,
} from 'lucide-react'
import ThemeToggle from './ThemeToggle'
import { AGENTS_META } from '@/lib/agents'
import { cn } from '@/lib/utils'

interface AgentHomeProps {
  onPick: (agentId: string) => void
  onOpenSettings?: () => void
}

function GlassCard({
  className,
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-white/10 bg-white/[0.04] backdrop-blur-md',
        'shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)]',
        className,
      )}
    >
      {children}
    </div>
  )
}

function Donut({ value }: { value: number }) {
  return (
    <div className="relative size-11 shrink-0">
      <svg viewBox="0 0 44 44" className="size-11 -rotate-90">
        <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
        <circle
          cx="22"
          cy="22"
          r="18"
          fill="none"
          stroke="#34d399"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${value} 100`}
          pathLength={100}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[10px] font-bold text-white">
        {value}%
      </span>
    </div>
  )
}

function Sparkline() {
  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20 text-emerald-400" fill="none">
      <polyline
        points="0,20 12,16 24,17 36,10 48,12 60,5 72,7 80,2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const BARS = [38, 62, 48, 78, 66, 96]

const TRUST = [
  { icon: ShieldCheckIcon, value: '6 Agent', label: 'Multi-agent siap' },
  { icon: ZapIcon, value: 'Instant', label: 'Mulai langsung' },
  { icon: GlobeIcon, value: 'Multi Model', label: '3 tier model' },
  { icon: ClockIcon, value: '24/7', label: 'Selalu siap' },
]

export default function AgentHome({
  onPick,
  onOpenSettings,
}: AgentHomeProps) {
  return (
    <div className="font-display min-h-dvh bg-[#04080A] text-slate-200 antialiased selection:bg-emerald-500 selection:text-white">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-sm font-extrabold tracking-widest text-emerald-300">
            BO
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base font-extrabold tracking-tight text-white">BOLO</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-bold tracking-[0.14em] text-slate-400 uppercase">
              Multi-Agent
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-slate-300 sm:flex">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.6)]" />
            6 Agent Siap
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Buka Pengaturan API Key"
              title="Pengaturan (BYOK API Key)"
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-all hover:border-white/20 hover:bg-white/10 active:scale-95"
            >
              <SettingsIcon className="size-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 pb-16">
        <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[#071009]">
          <div className="pointer-events-none absolute -top-48 left-1/4 h-[28rem] w-[28rem] rounded-full bg-emerald-600/25 blur-[130px]" />
          <div className="pointer-events-none absolute -right-24 -bottom-32 h-80 w-80 rounded-full bg-emerald-400/10 blur-[110px]" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_0%,rgba(16,185,129,0.14),transparent_55%)]" />

          <div className="relative grid items-center gap-10 p-8 md:p-12 lg:grid-cols-[1.05fr_1fr]">
            <div>
              <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight text-white md:text-6xl">
                Semua Agent AI
                <span className="mt-1 block text-slate-400">Dalam Satu Atap</span>
              </h1>
              <p className="mt-6 max-w-lg text-base leading-relaxed text-slate-300 md:text-lg">
                BOLO menghimpun 6 agent spesialis — dengan <strong className="font-bold text-white">layanan pelanggan, analisis data, coding</strong>, dan <strong className="font-bold text-white">spreadsheet + Google Apps Script</strong>. Pilih agent, ketik kebutuhan, <strong className="font-bold text-white">dapatkan hasil instan</strong>.
              </p>
              <div className="mt-8">
                <a
                  href="#agents"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-emerald-700 shadow-[0_10px_30px_-8px_rgba(255,255,255,0.35)] transition-all duration-200 hover:scale-[1.02] hover:shadow-[0_14px_36px_-8px_rgba(255,255,255,0.45)] active:scale-[0.98]"
                >
                  Mulai Sekarang
                  <ArrowRightIcon className="size-4" />
                </a>
              </div>
            </div>

            <div className="relative">
              <div className="pointer-events-none absolute top-1/3 left-1/3 h-56 w-56 rounded-full bg-emerald-500/20 blur-[90px]" />
              <div className="relative grid grid-cols-2 gap-3">
                <GlassCard className="animate-float-y p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Backend
                  </div>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-white">Online</p>
                  <p className="text-[11px] text-slate-500">port 4111 · SSE</p>
                </GlassCard>
                <GlassCard className="animate-float-y-2 p-4 lg:translate-y-5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Frontend
                  </div>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-white">Live</p>
                  <p className="text-[11px] text-slate-500">port 3000 · HMR</p>
                </GlassCard>

                <GlassCard className="animate-float-y-3 col-span-2 flex items-center gap-3 p-3.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-400/15 text-sm font-bold text-emerald-300">
                    ✓
                  </span>
                  <div>
                    <p className="text-xs font-bold text-white">System Status: Optimal</p>
                    <p className="text-[11px] text-slate-500">Real-time monitoring active</p>
                  </div>
                </GlassCard>

                <GlassCard className="animate-float-y-2 relative p-4">
                  <div className="flex gap-1">
                    <span className="h-2 w-2 rounded-full bg-red-400/80" />
                    <span className="h-2 w-2 rounded-full bg-amber-400/80" />
                    <span className="h-2 w-2 rounded-full bg-emerald-400/80" />
                  </div>
                  <p className="mt-3 font-mono text-xl font-bold text-white">{'</>'}</p>
                  <span className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full bg-emerald-400 text-sm font-bold text-emerald-950 shadow-[0_0_16px_2px_rgba(52,211,153,0.5)]">
                    ✓
                  </span>
                </GlassCard>
                <GlassCard className="animate-float-y flex items-end justify-between gap-2 p-4 lg:translate-y-5">
                  <div className="flex h-20 flex-1 items-end gap-1.5">
                    {BARS.map((h, i) => (
                      <div
                        key={i}
                        style={{ height: `${h}%` }}
                        className="flex-1 rounded-sm bg-gradient-to-t from-emerald-600 to-emerald-300"
                      />
                    ))}
                  </div>
                  <TrendingUpIcon className="size-5 shrink-0 text-emerald-400" />
                </GlassCard>

                <div className="col-span-2 grid grid-cols-3 gap-3">
                  <GlassCard className="flex items-center gap-2.5 p-3">
                    <Donut value={45} />
                    <div>
                      <p className="text-[10px] font-semibold text-slate-400">CPU</p>
                      <Sparkline />
                    </div>
                  </GlassCard>
                  <GlassCard className="flex items-center gap-2.5 p-3">
                    <Donut value={68} />
                    <div>
                      <p className="text-[10px] font-semibold text-slate-400">Memory</p>
                      <Sparkline />
                    </div>
                  </GlassCard>
                  <GlassCard className="p-3">
                    <p className="text-[10px] font-semibold text-slate-400">Network I/O</p>
                    <p className="mt-1 text-[11px] font-bold text-emerald-300">↑ 120 MB/s</p>
                    <p className="text-[11px] font-bold text-slate-300">↓ 80 MB/s</p>
                  </GlassCard>
                </div>
              </div>
            </div>
          </div>

          <div className="relative grid grid-cols-2 divide-x divide-white/10 border-t border-white/10 md:grid-cols-4">
            {TRUST.map((t) => {
              const Icon = t.icon
              return (
                <div key={t.label} className="flex flex-col items-center gap-1 px-4 py-5 text-center">
                  <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-white">
                    <Icon className="size-4 text-slate-300" />
                    {t.value}
                  </span>
                  <span className="text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                    {t.label}
                  </span>
                </div>
              )
            })}
          </div>
        </section>

        <section id="agents" className="mt-12 scroll-mt-6">
          <div className="mb-5 flex items-end justify-between">
            <div className="flex items-baseline gap-2.5">
              <h2 className="flex items-center gap-2 text-sm font-extrabold tracking-tight text-white">
                <BotIcon className="size-4 text-emerald-400" />
                Pilih Agent
              </h2>
              <span className="text-xs text-slate-500">6 agent tersedia</span>
            </div>
            <span className="hidden text-[11px] font-semibold tracking-wider text-slate-500 uppercase sm:block">
              Klik kartu untuk mulai chat
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {AGENTS_META.map((agent) => {
              const Icon = agent.icon
              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => onPick(agent.id)}
                  className="group relative flex flex-col overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-5 text-left backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-emerald-400/40 hover:shadow-[0_20px_50px_-16px_rgba(16,185,129,0.45)] active:scale-[0.99]"
                >
                  <div className="pointer-events-none absolute -top-24 -right-24 h-48 w-48 rounded-full bg-emerald-500/15 blur-[70px] opacity-60 transition-opacity duration-300 group-hover:opacity-100" />
                  <div className="relative flex items-start justify-between">
                    <div className="flex size-11 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300 shadow-[0_0_20px_-4px_rgba(52,211,153,0.5)] transition-shadow duration-300 group-hover:shadow-[0_0_28px_-2px_rgba(52,211,153,0.7)]">
                      <Icon className="size-5" />
                    </div>
                    <span className="rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-wider text-emerald-300 uppercase">
                      {agent.badge}
                    </span>
                  </div>
                  <h3 className="relative mt-4 text-base font-extrabold tracking-tight text-white">
                    {agent.label}
                  </h3>
                  <p className="relative mt-1 flex-1 text-xs leading-relaxed text-slate-400">
                    {agent.detail}
                  </p>
                  <span className="relative mt-4 flex items-center gap-1 text-xs font-bold text-emerald-300 transition-transform duration-200 group-hover:translate-x-0.5">
                    Mulai chat
                    <ArrowRightIcon className="size-3.5" />
                  </span>
                </button>
              )
            })}
          </div>

          <p className="mt-8 text-center text-[11px] text-slate-600">
            Model bahasa bisa diganti kapan saja dari dalam ruang chat via pemilih model.
          </p>
        </section>
      </main>
    </div>
  )
}
