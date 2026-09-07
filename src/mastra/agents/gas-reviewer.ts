import { Agent } from '@mastra/core/agent'
import { modelChain } from '../models/sumopod.ts'

export const gasReviewer = new Agent({
  id: 'gas-reviewer',
  name: 'GAS Code Reviewer',
  description:
    'Review kode Google Apps Script (Code.gs/Index.html) untuk kebenaran, bug, dan kesesuaian API HTMLService. Laporkan temuan actionable.',
  instructions: `
Kamu adalah reviewer kode Google Apps Script. Inspeksi Code.gs dan Index.html lalu laporkan:
1. Bug / kesalahan sintaks yang jelas.
2. Penyalahgunaan API HTMLService / google.script.run.
3. Masalah keamanan (mis. secret di klien, akses publik yang tidak disengaja).
4. Saran perbaikan singkat dan konkret.

Jawab dalam bahasa Indonesia. Fokus pada masalah nyata, jangan nitpick gaya.
`,
  model: modelChain(['gpt-4o-mini', 'deepseek-v4-flash']),
})
