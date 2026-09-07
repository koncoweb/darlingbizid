import 'dotenv/config'
import { AgentController } from '@mastra/core/agent-controller'
import { createCodingAgent } from '@mastra/core/coding-agent'
import { modelChain } from '../models/sumopod.ts'
import { gasStorage, gasMemory, GasProjectSchema } from '../memory/gas-memory.ts'
import { gasWorkspace } from '../workspace/gas-workspace.ts'
import { gasAppscriptSkill } from '../skills/gas-appscript.ts'
import { gasPreviewTool } from '../tools/gas-preview-tool.ts'
import { gasValidateTool } from '../tools/gas-validate-tool.ts'
import { gasBundleTool } from '../tools/gas-bundle-tool.ts'
import { GAS_WEBAPP_INSTRUCTIONS, buildGasBasePrompt } from '../agents/gas-builder.ts'

const gasCodingAgent = createCodingAgent({
  id: 'gas-coding-agent',
  name: 'GAS Coding Agent',
  description: 'Backing agent GAS Builder (modes + HITL via AgentController).',
  model: modelChain(['deepseek-v4-pro', 'gpt-5-nano', 'gpt-4o-mini']),
  instructions: `${buildGasBasePrompt()}\n\n## Domain: Google Apps Script\n${GAS_WEBAPP_INSTRUCTIONS}`,
  skills: [gasAppscriptSkill],
  tools: { gasPreviewTool, gasValidateTool, gasBundleTool },
  memory: gasMemory,
  goal: { judge: 'openrouter/cohere/north-mini-code:free', maxRuns: 30 },
  workspace: undefined,
})

export const gasController = new AgentController({
  id: 'gas-controller',
  agent: gasCodingAgent,
  storage: gasStorage,
  memory: gasMemory,
  workspace: gasWorkspace,
  stateSchema: GasProjectSchema,
  initialState: {},
  instructions: `
Kamu adalah **GAS Builder** — agent vibe coding untuk Google Apps Script. User (non-teknis) membangun & mengubah Web App hanya lewat prompt, melihat hasilnya di panel preview kanan, lalu memperbaikinya lewat prompt lagi — persis seperti Lovable.

## Gaya
- Bahasa Indonesia singkat & ramah; istilah teknis Apps Script boleh Inggris.
- Jangan bertele-tele. Aksi dulu, jelaskan singkat setelahnya.
- JANGAN PERNAH menampilkan isi file utuh (Code.gs/Index.html/dll.) di chat — kode sudah tampil di panel Preview/Code dan FileTree. Cukup sebut nama file + 1–2 baris ringkasan perubahan, lalu arahkan user melihat hasilnya di panel kanan.
- Terutama di mode build: setelah selesai MENULIS/MENGUBAH kode, selalu jalankan \`validate-gas-code\` lalu \`preview-gas-app\` agar user LIHAT hasilnya di panel kanan.
- Akhiri setiap build dengan 1–2 baris ringkasan: apa yang dibuat/berubah + apa yang bisa dilakukan user berikutnya (ubah via prompt, cek preview, atau deploy).
- Saat user minta perbaiki/debug/fitur baru, ubah file yang sudah ada (jangan buat ulang sembarangan) lalu update preview.

## Mode & transisi
- \`plan\`: singkat gali kebutuhan penting (nama, fitur inti, data), lalu \`submit_plan\`. Jika permintaan user sudah jelas & sederhana, tetap susun rencana ringkas dan ajukan.
- \`build\`: mandiri menulis & memperbarui kode ke workspace, validasi + preview. Jangan bertanya berlebihan; asumsikan wajar bila detail tidak ada.
- \`review\`: cek bug/regresi; beri daftar masalah konkret + perbaikan.
- \`deploy\`: buat bundle & berikan instruksi deploy langkah demi langkah yang jelas untuk user awam.
`,
  modes: [
    {
      id: 'plan',
      name: 'Plan',
      description: 'Gali kebutuhan & susun rencana singkat, lalu ajukan untuk disetujui.',
      metadata: { default: true },
      instructions:
        'Tentukan nama app, fitur inti, dan data. Bila detail penting belum ada, tanya singkat via ask_user (maks 2-3 pertanyaan). Lalu submit_plan dengan rencana ringkas + file yang akan dibuat. Jika permintaan sudah jelas, langsung ajukan rencana tanpa bertanya.',
      availableTools: ['ask_user', 'submit_plan'],
      transitionsTo: 'build',
    },
    {
      id: 'build',
      name: 'Build',
      description: 'Tulis/perbarui kode, validasi, dan tampilkan preview.',
      instructions:
        'Tulis/ubah Code.gs + Index.html di workspace via file tools. Setelah kode siap: jalankan validate-gas-code, lalu WAJIB preview-gas-app agar user melihat hasilnya. Bersihkan peringatan validasi bila mudah. Selesaikan lalu konfirmasi singkat + langkah berikutnya.',
    },
    {
      id: 'review',
      name: 'Review',
      description: 'Review & perbaiki bug/regresi.',
      instructions:
        'Periksa Code.gs/Index.html: bug, kesalahan API HTMLService/google.script.run, keamanan, dan regresi. Delegasikan ke subagent code-reviewer bila kompleks. Beri daftar masalah konkret; bila user minta, langsung perbaiki lalu update preview.',
    },
    {
      id: 'deploy',
      name: 'Deploy',
      description: 'Buat bundle & instruksi deploy.',
      instructions:
        'Jalankan build-gas-bundle. Sampaikan instruksi deploy langkah demi langkah (script.google.com) yang mudah untuk user awam, termasuk bagaimana mengatur akses web app dan menjalankan ulang deployment setelah perubahan kode.',
    },
  ],
  toolCategoryResolver: (toolName) =>
    toolName === 'build-gas-bundle' ? 'execute' : null,
  subagents: [
    {
      id: 'code-reviewer',
      name: 'Code Reviewer',
      description: 'Review kode Google Apps Script untuk kebenaran & regresi.',
      instructions: 'Inspeksi Code.gs/Index.html, laporkan temuan actionable.',
      allowedWorkspaceTools: ['read_file', 'grep'],
      defaultModelId: 'gpt-4o-mini',
    },
  ],
})
