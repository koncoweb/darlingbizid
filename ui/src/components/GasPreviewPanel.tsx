import {
  EyeIcon,
  FileCodeIcon,
  FileIcon,
  PanelLeftIcon,
} from 'lucide-react'
import { FileTree, FileTreeFile } from '@/components/ai-elements/file-tree'
import Markdown from '@/components/Markdown'
import { languageForPath, type FileInfo } from '@/lib/gas'

export type GasPreviewMode = 'preview' | 'code'

interface GasPreviewPanelProps {
  mobileView: 'chat' | 'preview'
  previewTitle: string
  previewMode: GasPreviewMode
  setPreviewMode: (mode: GasPreviewMode) => void
  previewHtml: string | null
  previewUrl: string | null
  fileTree: FileInfo[]
  selectedFile: string | null
  setSelectedFile: (path: string | null) => void
}

export default function GasPreviewPanel({
  mobileView,
  previewTitle,
  previewMode,
  setPreviewMode,
  previewHtml,
  previewUrl,
  fileTree,
  selectedFile,
  setSelectedFile,
}: GasPreviewPanelProps) {
  return (
    <div
      className={`${mobileView === 'preview' ? 'flex' : 'hidden'} min-w-0 flex-1 flex-col border-l border-stone-200/60 bg-[#F7F6F3] dark:border-border/60 dark:bg-background md:flex`}
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-stone-200/60 bg-white/70 px-4 py-2.5 backdrop-blur-sm dark:border-border/60 dark:bg-card/85">
        <PanelLeftIcon className="size-4 text-stone-400 dark:text-muted-foreground" />
        <span className="truncate text-sm font-bold tracking-[-0.01em] text-stone-900 dark:text-foreground">{previewTitle}</span>
        <div className="shadow-inner ml-auto flex items-center gap-1 rounded-2xl border border-stone-200/60 bg-stone-100/90 p-1 dark:border-border dark:bg-muted/60">
          <button
            type="button"
            onClick={() => setPreviewMode('preview')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs whitespace-nowrap transition-all duration-200 ${
              previewMode === 'preview'
                ? 'shadow-atelier-xs bg-white font-bold text-stone-950 dark:bg-card dark:text-foreground'
                : 'font-semibold text-stone-500 hover:text-stone-900 dark:text-muted-foreground dark:hover:text-foreground'
            }`}
          >
            <EyeIcon className="size-3.5" />
            Preview
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode('code')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs whitespace-nowrap transition-all duration-200 ${
              previewMode === 'code'
                ? 'shadow-atelier-xs bg-white font-bold text-stone-950 dark:bg-card dark:text-foreground'
                : 'font-semibold text-stone-500 hover:text-stone-900 dark:text-muted-foreground dark:hover:text-foreground'
            }`}
          >
            <FileCodeIcon className="size-3.5" />
            Code
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-hidden">
        {previewMode === 'preview' ? (
          previewHtml || previewUrl ? (
            <iframe
              key={previewUrl ?? 'srcDoc'}
              title={previewTitle}
              src={previewUrl ?? undefined}
              srcDoc={previewUrl ? undefined : (previewHtml ?? undefined)}
              sandbox="allow-scripts allow-same-origin"
              className="h-full w-full bg-white"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="shadow-atelier-xs flex size-14 items-center justify-center rounded-2xl border border-stone-200/80 bg-white text-stone-800 dark:border-border dark:bg-card dark:text-primary">
                <EyeIcon className="size-7" />
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
                Preview aplikasi akan tampil di sini setelah agent menjalankan
                <code className="mx-1 rounded-md border border-stone-200/70 bg-stone-100 px-1.5 py-0.5 font-mono text-xs dark:border-border dark:bg-muted">preview-gas-app</code>.
              </p>
            </div>
          )
        ) : fileTree.length > 0 ? (
          <div className="flex h-full">
            <div className="w-56 shrink-0 overflow-y-auto border-r border-stone-200/60 bg-white/50 p-2 dark:border-border/60 dark:bg-card/40">
              <button
                type="button"
                onClick={() => setPreviewMode('preview')}
                className="mb-2 flex w-full items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-semibold text-stone-500 transition-all duration-200 hover:bg-stone-100 hover:text-stone-900 dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground"
              >
                <EyeIcon className="size-3.5" />
                Lihat Preview
              </button>
              <FileTree
                selectedPath={selectedFile ?? undefined}
                onSelect={setSelectedFile}
                className="border-0"
              >
                {fileTree.map((f) => (
                  <FileTreeFile
                    key={f.path}
                    path={f.path}
                    name={f.path}
                    icon={
                      languageForPath(f.path) ? (
                        <FileCodeIcon className="size-4 text-muted-foreground" />
                      ) : (
                        <FileIcon className="size-4 text-muted-foreground" />
                      )
                    }
                  />
                ))}
              </FileTree>
            </div>
            <div className="min-w-0 flex-1 overflow-auto">
              {selectedFile ? (
                (() => {
                  const file = fileTree.find((f) => f.path === selectedFile)
                  if (!file) return null
                  if (file.path.endsWith('.md')) {
                    return (
                      <div className="p-4">
                        <Markdown>{file.content}</Markdown>
                      </div>
                    )
                  }
                  const lang = languageForPath(file.path)
                  return (
                    <div className="p-4">
                      <Markdown>{`\`\`\`${lang}\n${file.content}\n\`\`\``}</Markdown>
                    </div>
                  )
                })()
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Pilih file untuk melihat isinya
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="shadow-atelier-xs flex size-14 items-center justify-center rounded-2xl border border-stone-200/80 bg-white text-stone-800 dark:border-border dark:bg-card dark:text-primary">
              <FileCodeIcon className="size-7" />
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">Struktur file akan tampil di sini setelah agent menulis kode.</p>
          </div>
        )}
      </div>
    </div>
  )
}
