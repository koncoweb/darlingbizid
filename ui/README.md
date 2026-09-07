# Mastra Agentic UI

Frontend untuk chatbot multi-agent Mastra. Dibangun dengan React + Vite + AI SDK UI (v5), memakai pola **Agentic UI**: jawaban dirender sebagai markdown dan hasil tool dirender sebagai komponen visual (Generative UI).

## Features

- Chat streaming real-time via `useChat` (AI SDK v5)
- **Markdown rendering** — heading, tabel, kode + syntax highlight
- **Generative UI per-tool** — kalkulator, waktu, spreadsheet, formula dirender sebagai kartu visual
- **Switch agent** — pill selector dengan indikator aktif + header dinamis
- Copy jawaban, kursor streaming, blok reasoning, suggestion chips
- Responsive design + error handling

## Tech Stack

- React 18
- TypeScript
- Vite (dev server port 3000)
- AI SDK React hooks (`@ai-sdk/react` v2, `ai` v5)
- `react-markdown` + `remark-gfm` + `remark-breaks` + `rehype-highlight`
- Mastra backend (port 4111)

## Available Agents

1. **Customer Service** (`customer-service-agent`) — layanan pelanggan
2. **General Assistant** (`general-assistant`) — asisten serbaguna
3. **Data Analyst** (`data-analyst`) — analis data detail
4. **Coding Assistant** (`coding-assistant`) — pemrograman
5. **Spreadsheet Expert** (`spreadsheet-expert-agent`) — Excel & spreadsheet

## Available Tools (Generative UI)

- **Kalkulator** (`calculatorTool`) — kartu ekspresi + hasil
- **Waktu & zona waktu** (`datetimeTool`) — kartu tanggal/waktu
- **Spreadsheet** (`create-spreadsheet`, `preview-spreadsheet`, `export-excel`) — grid + aktivitas + export
- **Formula Excel** (`excel-functions`) — formula + penjelasan + validasi

## Development Setup

1. Pastikan backend Mastra berjalan (dari root proyek):
   ```bash
   npm run dev
   ```

2. Jalankan dev server UI:
   ```bash
   cd ui
   npm run dev
   ```

3. Buka browser ke http://localhost:3000

## API Integration

- **Base URL**: http://localhost:4111 (diproxy Vite)
- **Endpoint**: `/chat/{agentId}`
- **Method**: POST
- **Format**: AI SDK chat format (v5)

## UI Components

- **ChatWindow** — antarmuka chat utama (`useChat`, switch agent, render pesan)
- **Markdown** — render markdown + syntax highlight
- **ToolRenderer** — dispatcher Generative UI per-tool
- **ToolCardShell** — shell kartu status-aware (loading/error/selesai)
- **CalculatorCard / DateTimeCard / SpreadsheetCard / SpreadsheetBuilderCard / FormulaCard** — kartu per tool
- **ToolCall** — kartu tool generik (fallback)

## Styling

- CSS custom (bukan Tailwind) dengan CSS variables di `src/index.css`
- Tema markdown + syntax highlight (github-dark)
- Responsif + animasi
