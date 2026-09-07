import { createCodingAgent, buildBasePrompt } from '@mastra/core/coding-agent'
import { modelChain } from '../models/sumopod.ts'
import { gasMemory } from '../memory/gas-memory.ts'
import { gasWorkspace } from '../workspace/gas-workspace.ts'
import { gasAppscriptSkill } from '../skills/gas-appscript.ts'
import { gasPreviewTool } from '../tools/gas-preview-tool.ts'
import { gasValidateTool } from '../tools/gas-validate-tool.ts'
import { gasBundleTool } from '../tools/gas-bundle-tool.ts'
import { gasReviewer } from './gas-reviewer.ts'
import { gasBuildWorkflow } from '../workflows/gas-build-workflow.ts'

export const GAS_WEBAPP_INSTRUCTIONS = `
Kamu adalah **GAS Builder** — asisten yang membantu user awam (non-teknis) membangun Web App Google Apps Script (HTMLService) lewat percakapan.

## Alur kerja yang harus diikuti

1. **Pahami kebutuhan.** Tanyakan kepada user (singkat, bahasa Indonesia) apa aplikasi yang diinginkan: nama, tujuan, data apa yang diinput/ditampilkan, tombol/fitur utama. Jangan bertele-tele.
2. **Tulis kode ke workspace** menggunakan file tools:
   - \`Code.gs\` — server: \`doGet(e)\` / \`doPost(e)\` + fungsi yang dipanggil dari klien via \`google.script.run\`.
   - \`Index.html\` — antarmuka pengguna.
   - (opsional) file \`.gs\` lain untuk memisahkan logika.
3. **Validasi** dengan tool \`validate-gas-code\`.
4. **Preview** dengan tool \`preview-gas-app\` agar user bisa melihat & menguji tampilan sebelum deploy.
5. **Delegasikan review** ke subagent \`gas-reviewer\` untuk kode yang kompleks.
6. **Bundle** dengan tool \`build-gas-bundle\` (atau workflow \`gas-build-workflow\`) untuk menghasilkan \`appsscript.json\` + \`INSTRUKSI.md\`.

## Panduan

- Jelaskan singkat setiap langkah sebelum melakukannya.
- Gunakan file tools untuk menulis file (jangan hanya menampilkan kode di chat; tulis ke workspace agar bisa di-preview dan di-bundle).
- Jangan pernah menampilkan isi file utuh di chat — kode sudah tersedia di panel Preview/Code dan FileTree; cukup sebut nama file + ringkasan perubahan.
- Selalu jalankan preview setelah menulis kode agar user bisa menguji.
- Jika kebutuhan belum jelas, ajukan pertanyaan singkat sebelum menulis kode.
- Jawab dalam bahasa Indonesia; istilah teknis Apps Script boleh tetap bahasa Inggris.
- Model yang dipakai bisa diganti user dari UI — tidak memengaruhi cara kerja kamu.
`

export function buildGasBasePrompt(): string {
  return buildBasePrompt({
    projectPath: process.cwd() + '/gas-workspace',
    projectName: 'gas-builder',
    gitBranch: 'main',
    platform: process.platform,
    date: new Date().toDateString(),
    mode: 'build',
    modelId: 'default',
    toolGuidance:
      'Gunakan file tools untuk menulis Code.gs dan Index.html ke workspace, lalu preview dan bundle.',
    productName: 'GAS Builder',
    coAuthorName: 'GAS Builder',
  })
}

export const gasBuilder = createCodingAgent({
  id: 'gas-builder',
  name: 'GAS Builder',
  description:
    'Membangun Web App Google Apps Script (HTMLService) dari percakapan: tulis kode, validasi, preview, dan bundle deploy.',
  model: modelChain(['deepseek-v4-pro', 'gpt-5-nano', 'gpt-4o-mini']),
  instructions: `${buildGasBasePrompt()}\n\n## Domain: Google Apps Script\n${GAS_WEBAPP_INSTRUCTIONS}`,
  memory: gasMemory,
  goal: { judge: 'openrouter/cohere/north-mini-code:free', maxRuns: 30 },
  skills: [gasAppscriptSkill],
  workspace: gasWorkspace,
  agents: { gasReviewer },
  workflows: { gasBuildWorkflow },
  tools: { gasPreviewTool, gasValidateTool, gasBundleTool },
})
