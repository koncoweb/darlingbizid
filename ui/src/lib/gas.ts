export interface FileInfo {
  path: string
  content: string
}

export const MODE_LABELS: Record<string, string> = {
  plan: 'Merencanakan',
  build: 'Membangun',
  review: 'Meninjau',
  deploy: 'Mendesploy',
}

export const SUGGESTIONS = [
  'Buat aplikasi absensi sekolah sederhana',
  'Buat form pendaftaran yang menyimpan ke Google Spreadsheet',
  'Buat web app katalog produk sederhana',
]

export const QUICK_ACTIONS = [
  { icon: '✏️', label: 'Ubah tampilan lebih modern', prompt: 'Ubah tampilan aplikasi agar lebih modern dan rapi (warna, spacing, dan font).' },
  { icon: '🐛', label: 'Koreksi bug', prompt: 'Koreksi semua bug di kode aplikasi sekarang, lalu perbarui preview.' },
  { icon: '🧩', label: 'Tambah fitur', prompt: 'Tambahkan satu fitur baru yang berguna untuk aplikasi ini, lalu perbarui preview.' },
  { icon: '🚀', label: 'Siapkan deploy', prompt: 'Siapkan aplikasi untuk deploy: buat bundle dan beri instruksi langkah demi langkah.' },
]

const TOOL_LABELS: Record<string, string> = {
  skill: 'Memuat pengetahuan',
  mastra_workspace_write_file: 'Menulis file',
  mastra_workspace_read_file: 'Membaca file',
  mastra_workspace_list_files: 'Memeriksa workspace',
  mastra_workspace_edit_file: 'Mengedit file',
  mastra_workspace_delete_file: 'Menghapus file',
  gasValidateTool: 'Memvalidasi kode',
  gasPreviewTool: 'Membuat preview',
  gasBundleTool: 'Membuat bundle',
  updateWorkingMemory: 'Menyimpan konteks',
  subagent: 'Menjalankan subagent',
}

export function toolLabel(name: string): string {
  return TOOL_LABELS[name] ?? name.replace(/_/g, ' ')
}

export function languageForPath(path: string): string {
  if (path.endsWith('.gs') || path.endsWith('.js')) return 'javascript'
  if (path.endsWith('.html')) return 'html'
  if (path.endsWith('.json')) return 'json'
  if (path.endsWith('.ts')) return 'typescript'
  return ''
}
