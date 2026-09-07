import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import {
  getProject,
  ensureProject,
  readWorkspaceFile,
  listWorkspaceFiles,
  writeWorkspaceFile,
} from './gas-project-store.ts'

const MOCK_GOOGLE_SCRIPT_RUN = `
<script>
(function () {
  if (typeof google === 'undefined') window.google = {};
  if (!google.script) google.script = { run: {} };
  const makeMock = () => {
    const handler = { success: function () {}, failure: function () {} };
    const runner = {
      withSuccessHandler: function (fn) { handler.success = fn || handler.success; return runner; },
      withFailureHandler: function (fn) { handler.failure = fn || handler.failure; return runner; },
    };
    return new Proxy(runner, {
      get(target, prop) {
        if (prop in target) return target[prop];
        return function () {
          console.warn('[PREVIEW] google.script.run.' + String(prop) + '() dipanggil — hasil dimock.');
          setTimeout(function () {
            try { handler.success({ preview: true, mock: true, fn: String(prop) }); }
            catch (e) { /* abaikan */ }
          }, 150);
        };
      },
    });
  };
  google.script.run = makeMock();
})();
</script>
`

const PREVIEW_BANNER = `
<div style="margin:0;padding:8px 14px;font-family:system-ui,sans-serif;font-size:12px;background:#fff7e6;border-bottom:1px solid #ffe0a3;color:#8a6d1a;">
  ⚠️ Mode preview: <code style="font-weight:600;">google.script.run</code> dimock, belum terhubung ke server Apps Script.
</div>
`

export const gasPreviewTool = createTool({
  id: 'preview-gas-app',
  description:
    'Render pratinjau (preview) Web App Google Apps Script dari file Index.html di workspace, dengan google.script.run yang dimock. Gunakan setelah menulis kode agar user bisa melihat dan menguji tampilan sebelum deploy.',
  inputSchema: z.object({
    title: z.string().optional().describe('Judul aplikasi untuk preview'),
  }),
  outputSchema: z.object({
    success: z.boolean(),
    title: z.string(),
    html: z.string(),
    previewUrl: z.string(),
    fileCount: z.number(),
    files: z.array(z.string()),
    fileContents: z.array(z.object({ path: z.string(), content: z.string() })),
    message: z.string(),
  }),
  execute: async ({ title }, context) => {
    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'in-progress', message: 'Mempersiapkan preview...', step: 'prepare' },
    })

    const current = getProject() ?? ensureProject()
    const files = listWorkspaceFiles()
    const indexHtml = readWorkspaceFile('Index.html') ?? readWorkspaceFile('index.html')
    const fileContents = files
      .map((f) => ({ path: f, content: readWorkspaceFile(f) ?? '' }))
      .filter((f) => f.content.length > 0)

    if (!indexHtml) {
      await context?.writer?.custom({
        type: 'data-tool-progress',
        data: { status: 'done', message: 'Tidak ada Index.html untuk di-preview', step: 'complete' },
      })
      return {
        success: false,
        title: title || current.appName || 'GasApp',
        html: '',
        previewUrl: '',
        fileCount: files.length,
        files,
        fileContents,
        message:
          'Belum ada file Index.html di workspace. Tulis dulu file HTML aplikasi (mis. Index.html) sebelum preview.',
      }
    }

    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'in-progress', message: 'Membangun HTML preview...', step: 'build' },
    })

    const fullHtml = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title || current.appName || 'GasApp'}</title>
</head>
<body>
${PREVIEW_BANNER}
${indexHtml}
${MOCK_GOOGLE_SCRIPT_RUN}
</body>
</html>`

    const previewFile = 'preview.html'
    writeWorkspaceFile(previewFile, fullHtml)
    const previewUrl = `/gas-preview/${previewFile}?t=${Date.now()}`

    if (current) {
      current.status = 'previewed'
    }

    await context?.writer?.custom({
      type: 'data-tool-progress',
      data: { status: 'done', message: `Preview siap (${files.length} file)`, step: 'complete' },
    })

    return {
      success: true,
      title: title || current.appName || 'GasApp',
      html: fullHtml,
      previewUrl,
      fileCount: files.length,
      files,
      fileContents,
      message: `Preview dibuat dari Index.html (${files.length} file di workspace).`,
    }
  },
  toModelOutput: (output) => ({
    type: 'content',
    value: [{ type: 'text', text: output.message }],
  }),
})
