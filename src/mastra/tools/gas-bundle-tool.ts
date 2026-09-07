import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import {
  getProject,
  ensureProject,
  readWorkspaceFile,
  writeWorkspaceFile,
  listWorkspaceFiles,
} from './gas-project-store.ts'

export interface GasBundleResult {
  success: boolean
  appName: string
  manifest: string
  instructions: string
  files: string[]
  fileContents: { path: string; content: string }[]
  message: string
}

function extractQuoted(code: string, pattern: RegExp): string[] {
  const out: string[] = []
  for (const m of code.matchAll(pattern)) {
    if (m[1]) out.push(m[1])
  }
  return [...new Set(out)]
}

function extractNames(code: string): { spreadsheets: string[]; sheets: string[] } {
  const spreadsheets = extractQuoted(code, /SpreadsheetApp\.create\(\s*['"]([^'"]+)['"]/g)
  const sheets = [
    ...extractQuoted(code, /getSheetByName\(\s*['"]([^'"]+)['"]/g),
    ...extractQuoted(code, /insertSheet\(\s*['"]([^'"]+)['"]/g),
    ...extractQuoted(code, /setName\(\s*['"]([^'"]+)['"]/g),
  ]
  return { spreadsheets, sheets }
}

export function buildBundle(): GasBundleResult {
  const current = getProject() ?? ensureProject()
  const files = listWorkspaceFiles()
  const gsFiles = files.filter((f) => f.endsWith('.gs'))
  const htmlFiles = files.filter((f) => f.endsWith('.html'))
  const codeContent = gsFiles.map((f) => readWorkspaceFile(f) || '').join('\n\n')

  const manifest = JSON.stringify(
    {
      timeZone: 'Asia/Jakarta',
      dependencies: {},
      exceptionLogging: 'STACKDRIVER',
      runtimeVersion: 'V8',
      webapp: {
        access: 'ANYONE_ANONYMOUS',
        executeAs: 'USER_ACCESSING',
      },
    },
    null,
    2,
  )

  writeWorkspaceFile('appsscript.json', manifest)

  const { spreadsheets, sheets } = extractNames(codeContent)
  const resourceLines: string[] = []
  if (spreadsheets.length > 0) {
    resourceLines.push(`- **Google Spreadsheet** yang dibuat otomatis: ${spreadsheets.map((s) => `\`${s}\``).join(', ')}`)
  }
  if (sheets.length > 0) {
    resourceLines.push(`- **Sheet** yang dipakai: ${sheets.map((s) => `\`${s}\``).join(', ')}`)
  }

  const instructions = `# Cara Deploy: ${current.appName || 'GasApp'}

## Ringkasan
- Web App Google Apps Script (HTMLService)
- ${gsFiles.length} file server (.gs), ${htmlFiles.length} file HTML

## Yang perlu disiapkan user
${resourceLines.length > 0 ? resourceLines.join('\n') : '- Tidak ada resource eksternal khusus.'}

## File proyek
${files.map((f) => `- \`${f}\``).join('\n')}

## Langkah deploy (Google Apps Script Editor)
1. Buka https://script.google.com lalu klik **New project**.
2. Hapus isi \`Code.gs\`, salin isi file \`Code.gs\` di bawah ke editor.
3. Tambah file HTML: **+** → **HTML**, beri nama \`Index\` (tanpa ekstensi), tempel isi \`Index.html\`.
4. Salin isi \`appsscript.json\` ke **Project Settings → Show "appsscript.json" manifest**.
5. Klik **Deploy → New deployment → Web app**.
6. Pilih **Execute as: Me** dan **Who has access: Anyone** (sesuai kebutuhan).
7. Salin **Web app URL** (format \`https://script.google.com/macros/s/<SCRIPT_ID>/exec\`).

## Kode (Code.gs)
\`\`\`javascript
${codeContent || '// (kosong — isi doGet/doPost di sini)'}
\`\`\`
`

  writeWorkspaceFile('INSTRUKSI.md', instructions)

  if (current) {
    current.status = 'bundled'
  }

  const allFiles = [...new Set([...files, 'appsscript.json', 'INSTRUKSI.md'])]
  const fileContentsMap = new Map<string, string>()
  for (const f of files) fileContentsMap.set(f, readWorkspaceFile(f) ?? '')
  fileContentsMap.set('appsscript.json', manifest)
  fileContentsMap.set('INSTRUKSI.md', instructions)
  const fileContents = [...fileContentsMap.entries()]
    .filter(([, content]) => content.length > 0)
    .map(([path, content]) => ({ path, content }))

  return {
    success: true,
    appName: current.appName || 'GasApp',
    manifest,
    instructions,
    files: allFiles,
    fileContents,
    message: `Bundle siap: ${files.length} file + appsscript.json + INSTRUKSI.md.`,
  }
}

export const gasBundleTool = createTool({
  id: 'build-gas-bundle',
  description:
    'Buat bundle siap deploy Google Apps Script: appsscript.json + INSTRUKSI.md + kumpulan file .gs/.html dari workspace. Gunakan setelah kode selesai dan sudah divalidasi/dipreview.',
  inputSchema: z.object({
    appName: z.string().optional().describe('Nama aplikasi untuk bundle'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    appName: z.string(),
    manifest: z.string(),
    instructions: z.string(),
    files: z.array(z.string()),
    fileContents: z.array(z.object({ path: z.string(), content: z.string() })),
    message: z.string(),
  }),
  execute: async ({ appName }, context) => {
    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'in-progress', message: 'Mempersiapkan bundle deploy...', step: 'prepare' },
    })

    if (appName && getProject()) {
      const p = getProject()
      if (p) p.appName = appName
    }

    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'in-progress', message: 'Membangun appsscript.json & INSTRUKSI.md...', step: 'build' },
    })

    const result = buildBundle()

    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'done', message: `Bundle siap: ${result.files.length} file`, step: 'complete' },
    })

    return result
  },
  toModelOutput: (output) => ({
    type: 'content',
    value: [
      {
        type: 'text',
        text: `${output.message}\n\nFile: ${output.files.join(', ')}`,
      },
    ],
  }),
})
