import {
  ChartColumnIcon,
  Code2Icon,
  HammerIcon,
  HeadsetIcon,
  MessageCircleIcon,
  SheetIcon,
  type LucideIcon,
} from 'lucide-react'

export interface AgentMeta {
  id: string
  label: string
  desc: string
  detail: string
  badge: string
  tools: string
  accent: string
  glow: string
  icon: LucideIcon
}

export const AGENTS_META: AgentMeta[] = [
  {
    id: 'customer-service-agent',
    label: 'Customer Service',
    desc: 'Layanan pelanggan',
    detail: 'Jawaban ramah untuk keluhan, info produk, dan follow-up.',
    badge: 'Support',
    tools: 'calculator • datetime',
    accent: 'from-stone-950 via-stone-900 to-[#3a2e22]',
    glow: 'bg-emerald-400/20',
    icon: HeadsetIcon,
  },
  {
    id: 'general-assistant',
    label: 'General Assistant',
    desc: 'Asisten serbaguna',
    detail: 'Tanya apa saja — jawaban singkat, jelas, dan akurat.',
    badge: 'Populer',
    tools: 'calculator • datetime',
    accent: 'from-stone-950 via-stone-900 to-[#2b3440]',
    glow: 'bg-sky-400/20',
    icon: MessageCircleIcon,
  },
  {
    id: 'data-analyst',
    label: 'Data Analyst',
    desc: 'Analisis data mendalam',
    detail: 'Bedah angka dan temuan dengan contoh komprehensif.',
    badge: 'Pro',
    tools: 'calculator • datetime',
    accent: 'from-stone-950 via-stone-900 to-[#2f2b45]',
    glow: 'bg-violet-400/20',
    icon: ChartColumnIcon,
  },
  {
    id: 'coding-assistant',
    label: 'Coding Assistant',
    desc: 'Pemrograman & debugging',
    detail: 'Contoh kode siap pakai plus penjelasan sederhana.',
    badge: 'Dev',
    tools: 'calculator • datetime',
    accent: 'from-stone-950 via-stone-900 to-[#1f3a34]',
    glow: 'bg-teal-300/20',
    icon: Code2Icon,
  },
  {
    id: 'spreadsheet-expert-agent',
    label: 'Spreadsheet Expert',
    desc: 'Excel & spreadsheet',
    detail: 'Bangun workbook, formula advanced, lalu ekspor .xlsx.',
    badge: 'Excel',
    tools: '4 tools spreadsheet',
    accent: 'from-stone-950 via-stone-900 to-[#3d3524]',
    glow: 'bg-amber-300/20',
    icon: SheetIcon,
  },
  {
    id: 'gas-controller',
    label: 'GAS Builder',
    desc: 'Google Apps Script (multi-mode)',
    detail: 'Vibe coding Web App GAS: tulis, validasi, preview, deploy.',
    badge: 'Multi-mode',
    tools: 'plan • build • review • deploy',
    accent: 'from-stone-950 via-[#221a12] to-[#5a3a22]',
    glow: 'bg-orange-400/25',
    icon: HammerIcon,
  },
]
