import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { readWorkspaceFile, listWorkspaceFiles } from './gas-project-store.ts'

interface GasIssue {
  file: string
  severity: 'error' | 'warning'
  message: string
}

function countChar(text: string, ch: string): number {
  return text.split(ch).length - 1
}

function validateGs(code: string, file: string): GasIssue[] {
  const issues: GasIssue[] = []
  if (countChar(code, '{') !== countChar(code, '}')) {
    issues.push({ file, severity: 'error', message: 'Jumlah kurung kurawal { } tidak seimbang.' })
  }
  if (countChar(code, '(') !== countChar(code, ')')) {
    issues.push({ file, severity: 'error', message: 'Jumlah kurung buka/tutup ( ) tidak seimbang.' })
  }
  if (!/function\s+doGet\s*\(/.test(code) && !/function\s+doPost\s*\(/.test(code)) {
    issues.push({
      file,
      severity: 'warning',
      message: 'Tidak ditemukan doGet/doPost — Web App tidak akan merespons URL.',
    })
  }
  if (/require\s*\(/.test(code)) {
    issues.push({ file, severity: 'warning', message: 'Apps Script server tidak mendukung require().' })
  }
  if (!/HtmlService\.createHtmlOutput/.test(code) && !/HtmlService\.createTemplate/.test(code)) {
    issues.push({
      file,
      severity: 'warning',
      message: 'Tidak ada HtmlService.createHtmlOutput/… untuk mengirim halaman.',
    })
  }
  return issues
}

function validateHtml(code: string, file: string): GasIssue[] {
  const issues: GasIssue[] = []
  if (!/<html[\s>]/i.test(code) && !/<!doctype html>/i.test(code)) {
    issues.push({ file, severity: 'warning', message: 'File HTML sebaiknya dimulai dengan <!DOCTYPE html>.' })
  }
  if (/<\/?script[\s>]/i.test(code) && !/google\.script\.run/.test(code)) {
    issues.push({ file, severity: 'warning', message: 'Ada <script> tanpa google.script.run — interaksi server tidak aktif.' })
  }
  return issues
}

export const gasValidateTool = createTool({
  id: 'validate-gas-code',
  description:
    'Validasi statis kode Google Apps Script di workspace: cek keseimbangan kurung, keberadaan doGet/doPost, pemakaian HtmlService, dan masalah umum. Gunakan setelah menulis kode sebelum preview/deploy.',
  inputSchema: z.object({
    files: z.array(z.string()).optional().describe('Daftar file yang divalidasi; default semua file .gs/.html di workspace'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    valid: z.boolean(),
    fileCount: z.number(),
    issues: z.array(
      z.object({
        file: z.string(),
        severity: z.enum(['error', 'warning']),
        message: z.string(),
      }),
    ),
    summary: z.string(),
  }),
  execute: async ({ files }, context) => {
    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'in-progress', message: 'Memulai validasi kode...', step: 'start' },
    })

    const targetFiles = files && files.length > 0 ? files : listWorkspaceFiles()
    if (targetFiles.length === 0) {
      await context?.writer?.custom({
        type: 'data-tool-progress',
        data: { status: 'done', message: 'Tidak ada file untuk divalidasi', step: 'complete' },
      })
      return {
        success: false,
        valid: false,
        fileCount: 0,
        issues: [
          { file: 'workspace', severity: 'warning', message: 'Tidak ada file .gs/.html untuk divalidasi.' },
        ] as GasIssue[],
        summary: 'Tidak ada file untuk divalidasi.',
      }
    }

    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'in-progress', message: `Memvalidasi ${targetFiles.length} file...`, step: 'validate' },
    })

    const issues: GasIssue[] = []
    for (const file of targetFiles) {
      const content = readWorkspaceFile(file)
      if (!content) {
        issues.push({ file, severity: 'warning', message: `File "${file}" tidak ditemukan.` })
        continue
      }
      if (file.endsWith('.gs')) issues.push(...validateGs(content, file))
      else if (file.endsWith('.html')) issues.push(...validateHtml(content, file))
    }

    const errors = issues.filter((i) => i.severity === 'error')
    const valid = errors.length === 0
    const summary = valid
      ? `Validasi lolos untuk ${targetFiles.length} file (${issues.length} peringatan).`
      : `Ditemukan ${errors.length} error dan ${issues.length - errors.length} peringatan.`

    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'done', message: valid ? 'Validasi lolos' : `Ditemukan ${errors.length} error`, step: 'complete' },
    })

    return { success: true, valid, fileCount: targetFiles.length, issues, summary }
  },
  toModelOutput: (output) => ({
    type: 'content',
    value: [
      {
        type: 'text',
        text: output.summary + '\n' + output.issues.map((i) => `- [${i.severity}] ${i.file}: ${i.message}`).join('\n'),
      },
    ],
  }),
})
