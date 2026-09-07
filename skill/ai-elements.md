---
name: ai-elements
description: Panduan komponen AI Elements (library UI Vercel di atas shadcn/ui) untuk membangun UI chat AI-native di proyek ini. Mencakup katalog komponen (Chatbot/Code/Voice/Workflow/Utilities), status vendor, pola komposisi, PromptInput + model selector, Reasoning, Tool/Task untuk tool activity, dan cara men-vendor komponen baru. Gunakan saat membangun/mengedit UI chat dengan AI Elements.
version: 1.0.0
license: MIT
---

# AI Elements — Skill

Panduan komponen **AI Elements** (https://elements.ai-sdk.dev) untuk UI chat AI-native. Sumber katalog: `elements.ai-sdk.dev/components/*`.

## Konsep

AI Elements adalah **library komponen React** (Vercel) di atas **shadcn/ui** untuk membangun UI AI-native: chat (Message/Conversation), input (PromptInput), reasoning (Reasoning/ChainOfThought), tool activity (Tool/Task/Queue), konfirmasi (Confirmation), preview (WebPreview/Artifact), dan seterusnya.

- **Framework-agnostic**, tapi docs resmi menargetkan Next.js + Tailwind 4.
- **Proyek ini**: Vite + React 19 + Tailwind 4 + shadcn/ui → komponen di-**vendor** manual (disalin) ke `ui/src/components/ai-elements/` dan diadaptasi.
- **Pola inti = komposisi**: bangun dari sub-komponen kecil, bukan satu komponen monolitik.

## Setup Vendor (proyek ini)

- Lokasi: `ui/src/components/ai-elements/{nama}.tsx`.
- Adaptasi saat vendor:
  - Import base shadcn dari `@/components/ui/*` dan `cn()` dari `@/lib/utils`.
  - **Markdown**: `MessageResponse`/`ReasoningContent` memakai `react-markdown` (bukan `streamdown`), jadi catatan `@source "../node_modules/streamdown/dist/*.js"` dari docs **TIDAK berlaku**.
  - **Tanpa** `shiki`/`katex`/`mermaid` — bundle tetap ringan. Konsekuensi: komponen yang butuh Shiki (mis. `CodeBlock`) perlu menambah `shiki` bila di-vendor.
- React 19 + Tailwind 4 (bukan React 18 — catatan lama "tidak drop-in" sudah tidak relevan).

## Status Komponen

| Komponen | Status |
|---|---|
| `message`, `conversation`, `reasoning`, `chain-of-thought`, `plan`, `task`, `shimmer`, `checkpoint`, `prompt-input`, `suggestion`, `file-tree`, `queue` | ✅ Sudah di-vendor |
| Lainnya (tool, confirmation, attachments, model-selector, sources, context, inline-citation, code-block, web-preview, artifact, terminal, dst.) | ❌ Belum — vendor bila perlu |

## Referensi per Komponen

### Chatbot

#### `Message` — `message`
- **Fungsi**: suite inti rendering pesan chat (markdown, branching, aksi).
- **Sub**: `Message`, `MessageContent`, `MessageResponse`, `MessageActions`, `MessageAction`, `MessageBranch*`, `MessageToolbar`.
- **Props kunci**: `Message.from` (`user|assistant|system`); `MessageResponse` (`parseIncompleteMarkdown`, `components`, `remark/rehypePlugins`); `MessageAction` (`tooltip`, `label`).
- **Status**: ✅ vendor (adaptasi: react-markdown, bukan streamdown).

#### `Conversation` — `conversation`
- **Fungsi**: membungkus pesan + auto-scroll ke bawah, tombol scroll, empty state, unduh markdown.
- **Sub**: `Conversation`, `ConversationContent`, `ConversationEmptyState`, `ConversationScrollButton`, `ConversationDownload` (+ util `messagesToMarkdown`).
- **Props kunci**: `ConversationEmptyState` (`title`, `description`, `icon`); `ConversationDownload` (`messages`, `filename`).
- **Status**: ✅ vendor.

#### `PromptInput` — `prompt-input`
- **Fungsi**: composer pesan — textarea auto-resize, attachments, screenshot, submit, model select.
- **Sub**: `PromptInput`, `PromptInputTextarea`, `PromptInputFooter`, `PromptInputTools`, `PromptInputSubmit`, `PromptInputSelect*`, `PromptInputActionAddAttachments`, `PromptInputActionAddScreenshot`, `PromptInputProvider`, dst. (+ hooks `usePromptInputAttachments`, `usePromptInputController`).
- **Props kunci**: `PromptInput.onSubmit` (`{ text }`); `PromptInputSubmit.status` (`submitted|streaming|error|ready`) + `onStop`; `PromptInputTextarea` (textarea props).
- **Status**: ✅ vendor (subset: Textarea/Footer/Tools/Submit/Select*).

#### `Reasoning` — `reasoning`
- **Fungsi**: panel collapsible untuk reasoning model; auto-open saat streaming, auto-close setelah selesai.
- **Sub**: `Reasoning`, `ReasoningTrigger`, `ReasoningContent` (+ hook `useReasoning`).
- **Props kunci**: `Reasoning` (`isStreaming`, `open`, `defaultOpen`, `duration`); `ReasoningTrigger.getThinkingMessage`.
- **Status**: ✅ vendor. **Gotcha**: `defaultOpen={false}` → `isExplicitlyClosed=true` → tidak auto-open saat streaming (pakai ini agar reasoning tidak memenuhi layar).

#### `ChainOfThought` — `chain-of-thought`
- **Fungsi**: visualisasi reasoning bertahap dengan status + search result + gambar.
- **Sub**: `ChainOfThought`, `ChainOfThoughtHeader`, `ChainOfThoughtStep`, `ChainOfThoughtSearchResults`, `ChainOfThoughtContent`, `ChainOfThoughtImage`.
- **Props kunci**: `ChainOfThoughtStep` (`icon`, `label`, `description`, `status: complete|active|pending`).
- **Status**: ✅ vendor.

#### `Plan` — `plan`
- **Fungsi**: tampilan rencana eksekusi AI, collapsible + shimmer saat streaming.
- **Sub**: `Plan`, `PlanHeader`, `PlanTitle`, `PlanDescription`, `PlanTrigger`, `PlanContent`.
- **Props kunci**: `Plan` (`isStreaming`, `defaultOpen`).
- **Status**: ✅ vendor.

#### `Task` — `task`
- **Fungsi**: daftar tugas collapsible untuk progres workflow, dengan status.
- **Sub**: `Task`, `TaskItem`, `TaskItemFile`, `TaskTrigger`, `TaskContent`.
- **Props kunci**: `Task.defaultOpen`; `TaskTrigger.title` (required).
- **Status**: ✅ vendor.

#### `Shimmer` — `shimmer`
- **Fungsi**: animasi shimmer untuk loading state.
- **Sub**: `Shimmer` (single).
- **Props kunci**: `as` (element), `duration` (2s), `spread`.
- **Status**: ✅ vendor.

#### `Checkpoint` — `checkpoint`
- **Fungsi**: penanda titik percakapan + tombol kembali (revert).
- **Sub**: `Checkpoint`, `CheckpointIcon`, `CheckpointTrigger`.
- **Status**: ✅ vendor.

#### `Suggestion` — `suggestion`
- **Fungsi**: baris tombol saran yang bisa diklik.
- **Sub**: `Suggestion`, `Suggestions`.
- **Props kunci**: `Suggestion.suggestion` (required) + `onClick(suggestion)`.
- **Status**: ✅ vendor.

#### `Tool` — `tool`
- **Fungsi**: tampilan collapsible detail tool invocation (input/output/state) + status badge.
- **Sub**: `Tool`, `ToolContent`, `ToolHeader`, `ToolInput`, `ToolOutput` (+ util `getStatusBadge`).
- **Props kunci**: `ToolHeader` (`type`, `state`, `title`, `toolName` untuk `dynamic-tool`); `ToolOutput` (`output`, `errorText`).
- **Status**: ❌ belum. AI SDK `ToolUIPart`-specific + butuh `CodeBlock`/shiki.

#### `Queue` — `queue`
- **Fungsi**: daftar message/todo/attachments + section collapsible untuk progres workflow.
- **Sub**: `Queue`, `QueueSection*`, `QueueList`, `QueueItem*`, `QueueItemAttachment/Image/File`.
- **Props kunci**: `QueueSection.defaultOpen`; `QueueItemContent.completed`.
- **Status**: ✅ vendor. Siap dipakai untuk daftar tugas (Fase 2 task tools).

#### `Confirmation` — `confirmation`
- **Fungsi**: UI konfirmasi untuk tool-execution approval (request/accepted/rejected).
- **Sub**: `Confirmation`, `ConfirmationTitle`, `ConfirmationRequest`, `ConfirmationAccepted`, `ConfirmationRejected`, `ConfirmationActions`, `ConfirmationAction`.
- **Props kunci**: `Confirmation` (`approval`, `state`); `ConfirmationAction` (Button, dengan `addToolApprovalResponse`).
- **Status**: ❌ belum. Berguna untuk HITL approval (`gas-controller`).

#### `Attachments` — `attachments`
- **Fungsi**: tampilan file attachment/source document dengan deteksi tipe media.
- **Sub**: `Attachments`, `Attachment`, `AttachmentPreview`, `AttachmentInfo`, `AttachmentRemove`, `AttachmentHoverCard*`, `AttachmentEmpty`.
- **Props kunci**: `Attachments.variant` (`grid|inline|list`); util `getMediaCategory`, `getAttachmentLabel`.
- **Status**: ❌ belum. Dibutuhkan untuk input multimodal.

#### `ModelSelector` — `model-selector`
- **Fungsi**: command palette (cmdk) untuk memilih model, ter-grup per provider.
- **Sub**: `ModelSelector`, `ModelSelectorTrigger/Content/Dialog`, `ModelSelectorInput/List/Empty/Group/Item`, dst.
- **Props kunci**: `ModelSelectorLogo.provider` (required).
- **Status**: ❌ belum. Proyek memakai `PromptInputSelect` untuk model selector (lebih ringan).

#### `Sources` — `sources`
- **Fungsi**: daftar sumber/sitasi collapsible.
- **Sub**: `Sources`, `SourcesTrigger`, `SourcesContent`, `Source`.
- **Props kunci**: `SourcesTrigger.count` (required).

#### `Context` — `context`
- **Fungsi**: menampilkan pemakaian context-window (token input/output/reasoning/cache + estimasi biaya).
- **Sub**: `Context`, `ContextTrigger`, `ContextContent`, `ContextInputUsage`, dst.
- **Props kunci**: `Context` (`maxTokens`, `usedTokens`, `usage`, `modelId`).

#### `InlineCitation` — `inline-citation`
- **Fungsi**: pill sitasi bernomor inline + hover card detail sumber/kutipan.
- **Sub**: `InlineCitation`, `InlineCitationText`, `InlineCitationCard*`, `InlineCitationCarousel*`, dst.
- **Props kunci**: `InlineCitationCardTrigger.sources`.

### Code

#### `WebPreview` — `web-preview`
- **Fungsi**: preview UI di iframe + navigasi URL + mode device responsive + console log.
- **Sub**: `WebPreview`, `WebPreviewNavigation*`, `WebPreviewUrl`, `WebPreviewBody`, `WebPreviewConsole`.
- **Props kunci**: `defaultUrl`; `WebPreviewBody.src`; `WebPreviewConsole.logs`.
- **Status**: ❌ belum. **Alternatif proyek**: GasControllerChat sudah render preview via `<iframe srcDoc>` langsung (tanpa komponen ini).

#### `Artifact` — `artifact`
- **Fungsi**: kontainer terstruktur untuk konten hasil generate (kode/dokumen) + header + tombol aksi.
- **Sub**: `Artifact`, `ArtifactHeader`, `ArtifactTitle`, `ArtifactActions`, `ArtifactAction`, `ArtifactContent`.
- **Props kunci**: `ArtifactAction` (`tooltip`, `label`, `icon`).

#### `CodeBlock` — `code-block`
- **Fungsi**: syntax highlight (Shiki), nomor baris, copy-to-clipboard.
- **Sub**: `CodeBlock`, `CodeBlockHeader`, `CodeBlockTitle`, `CodeBlockCopyButton`, `CodeBlockLanguageSelector*`, `CodeBlockContainer`, `CodeBlockContent`.
- **Props kunci**: `code`, `language`, `showLineNumbers`.
- **Status**: ❌ belum (butuh `shiki`). Proyek memakai `Markdown.tsx` (react-markdown + highlight.js) untuk kode.

#### `Terminal` — `terminal`
- **Fungsi**: output console streaming dengan warna ANSI + auto-scroll + clear/copy.
- **Sub**: `Terminal`, `TerminalHeader`, `TerminalTitle`, `TerminalStatus`, `TerminalContent`, `TerminalClearButton`, `TerminalCopyButton`.
- **Props kunci**: `output` (ANSI string), `isStreaming`, `autoScroll`.

#### `FileTree` — `file-tree`
- **Fungsi**: struktur file/folder hierarkis + expand/collapse + seleksi.
- **Sub**: `FileTree`, `FileTreeFolder`, `FileTreeFile`, `FileTreeIcon`, `FileTreeName`.
- **Props kunci**: `expanded`, `selectedPath`, `onSelect`.
- **Status**: ✅ vendor. Dipakai di mode Code `GasControllerChat`.

#### `Sandbox` — `sandbox`
- **Fungsi**: kontainer kode + output eksekusi (tab Code/Output), pasang dengan `CodeBlock`/`StackTrace`.
- **Sub**: `Sandbox`, `SandboxHeader`, `SandboxContent`, `SandboxTabs*`.
- **Props kunci**: `SandboxHeader.state` (ToolUIPart state).

#### `StackTrace` — `stack-trace`
- **Fungsi**: stack trace JS/Node terformat + highlight + klik file path.
- **Sub**: `StackTrace`, `StackTraceHeader`, `StackTraceError`, `StackTraceContent`, `StackTraceFrames`.
- **Props kunci**: `trace`, `onFilePathClick`, `showInternalFrames`.

#### `Snippet` — `snippet`
- **Fungsi**: inline code pendek (perintah terminal) + copy.
- **Sub**: `Snippet`, `SnippetAddon`, `SnippetText`, `SnippetInput`, `SnippetCopyButton`.
- **Props kunci**: `code` (required).

#### `Commit` — `commit`
- **Fungsi**: detail commit (hash, pesan, author, file berubah + add/delete).
- **Sub**: `Commit`, `CommitHeader`, `CommitAuthor*`, `CommitInfo`, `CommitMessage`, `CommitFiles`, `CommitFile*`.
- **Props kunci**: `CommitHash`, `CommitFileStatus.status`.

#### `Agent` — `agent`
- **Fungsi**: menampilkan konfigurasi agent (model, instruksi, tools, output schema).
- **Sub**: `Agent`, `AgentHeader`, `AgentContent`, `AgentInstructions`, `AgentTools`, `AgentTool`, `AgentOutput`.
- **Props kunci**: `AgentHeader.name/model`; `AgentTool.tool`.

#### `JSXPreview` — `jsx-preview`
- **Fungsi**: render string JSX dinamis (`react-jsx-parser`) + streaming auto-close tag.
- **Sub**: `JSXPreview`, `JSXPreviewContent`, `JSXPreviewError`.
- **Props kunci**: `jsx` (required), `isStreaming`, `components`, `bindings`.

#### `PackageInfo` — `package-info`
- **Fungsi**: info dependency package + perubahan versi + badge tipe perubahan.
- **Sub**: `PackageInfo*`, `PackageInfoDependency`.
- **Props kunci**: `changeType` (major/minor/patch/added/removed).

#### `EnvironmentVariables` — `environment-variables`
- **Fungsi**: tampilan env var dengan masking + toggle + copy.
- **Sub**: `EnvironmentVariables`, `EnvironmentVariable*`.
- **Props kunci**: `showValues`/`defaultShowValues`.

#### `SchemaDisplay` — `schema-display`
- **Fungsi**: visualisasi endpoint REST (method, path, parameter, schema).
- **Sub**: `SchemaDisplay*`, `SchemaDisplayParameter`, `SchemaDisplayRequest/Response`.
- **Props kunci**: `method`, `path`, `parameters`, `requestBody`/`responseBody`.

#### `TestResults` — `test-results`
- **Fungsi**: hasil test suite + summary + progress + detail error.
- **Sub**: `TestResults`, `TestSuite`, `Test`, `TestResultsSummary`, `TestError*`.
- **Props kunci**: `summary` ({ passed, failed, skipped, total }).

### Voice

#### `AudioPlayer` — `audio-player`
- **Fungsi**: player audio (media-chrome) untuk hasil Speech AI SDK.
- **Props kunci**: `AudioPlayerElement.src`/`data`.

#### `SpeechInput` — `speech-input`
- **Fungsi**: tombol capture suara → teks (Web Speech API + fallback MediaRecorder).
- **Props kunci**: `onTranscriptionChange`, `onAudioRecorded`.

#### `Transcription` — `transcription`
- **Fungsi**: tampilan segmen transkripsi `transcribe()` + auto-highlight + seek.
- **Props kunci**: `segments`, `currentTime`, `onSeek`.

#### `MicSelector` — `mic-selector`
- **Fungsi**: dropdown pilih mic + izin + auto-deteksi.
- **Props kunci**: `value`/`onValueChange`; hook `useAudioDevices()`.

#### `VoiceSelector` — `voice-selector`
- **Fungsi**: dialog pilih suara AI + search + metadata + preview.
- **Props kunci**: `value`/`onValueChange`; hook `useVoiceSelector()`.

#### `Persona` — `persona`
- **Fungsi**: avatar AI animasi (Rive/WebGL2) yang bereaksi pada state (idle/listening/thinking/speaking).
- **Props kunci**: `state`, `variant`.

### Workflow (React Flow — `@xyflow/react`)

#### `Canvas` — `canvas`
- **Fungsi**: canvas React Flow siap pakai (pan-on-scroll, drag select, delete-key, auto-fit).
- **Props kunci**: `nodes`, `edges`, `nodeTypes`, `edgeTypes`.

#### `Node` — `node`
- **Fungsi**: node Card dengan handle koneksi (target kiri, source kanan).
- **Sub**: `Node`, `NodeHeader`, `NodeTitle`, `NodeDescription`, `NodeContent`, `NodeFooter`.
- **Props kunci**: `Node.handles` ({ target, source }).

#### `Edge` — `edge`
- **Fungsi**: dua tipe edge — `Temporary` (dashed) & `Animated` (indikator bergerak).
- **Props kunci**: `EdgeProps` standar.

#### `Connection` — `connection`
- **Fungsi**: garis koneksi bezier animasi + indikator target.
- **Props kunci**: `fromX/fromY/toX/toY`.

#### `Controls` — `controls`
- **Fungsi**: kontrol zoom/fit-view React Flow.
- **Props kunci**: `showZoom`, `showFitView`, `position`.

#### `Panel` — `panel`
- **Fungsi**: kontainer card terposisi di canvas.
- **Props kunci**: `position` (top-left/…/bottom-right).

#### `Toolbar` — `toolbar`
- **Fungsi**: toolbar menempel pada node (bawah default).
- **Props kunci**: `NodeToolbar` props.

### Utilities

#### `Image` — `image`
- **Fungsi**: menampilkan gambar hasil `generateImage` (auto data URL dari base64).
- **Props kunci**: `alt`; spreads `Experimental_GeneratedImage`.

#### `OpenIn` — `open-in-chat`
- **Fungsi**: dropdown buka query di platform chat lain (ChatGPT, Claude, dst.).
- **Props kunci**: `OpenIn.query`.

## Pola Penggunaan Penting

### Komposisi pesan (canonical)
```tsx
<Message from={role}>
  <MessageContent>
    <MessageResponse>{part.text}</MessageResponse>
  </MessageContent>
</Message>
```

### PromptInput + model selector
```tsx
<PromptInput onSubmit={({ text }) => send(text)}>
  <PromptInputTextarea value={input} onChange={...} />
  <PromptInputFooter>
    <PromptInputTools>
      <PromptInputSelect value={modelId} onValueChange={setModelId}>
        <PromptInputSelectTrigger aria-label="Pilih model"><PromptInputSelectValue /></PromptInputSelectTrigger>
        <PromptInputSelectContent>…tier Standard/Extra/Super…</PromptInputSelectContent>
      </PromptInputSelect>
    </PromptInputTools>
    <PromptInputSubmit status={running ? 'streaming' : 'ready'} onStop={stop} />
  </PromptInputFooter>
</PromptInput>
```

### Reasoning minimize default
```tsx
<Reasoning isStreaming={running} defaultOpen={false}>
  <ReasoningTrigger />
  <ReasoningContent>{reasoningText}</ReasoningContent>
</Reasoning>
```

### Tool activity (saat agent bekerja)
Pakai daftar langkah dari event `tool_start`/`tool_end` (spinner + label), atau komponen `Tool`/`Task`/`ChainOfThought` untuk AI SDK `ToolUIPart`.

## Gotcha Vendor (proyek ini)

1. **Markdown**: `MessageResponse`/`ReasoningContent` di-vendor memakai `react-markdown` (bukan `streamdown`). Jangan tambah `@source streamdown`.
2. **Tanpa shiki/katex/mermaid** — `CodeBlock` butuh `shiki` bila di-vendor; proyek memakai `Markdown.tsx` (highlight.js).
3. **`Reasoning` auto-open** saat `isStreaming` — set `defaultOpen={false}` agar minimize default.
4. **`PromptInputSubmit`** butuh `status` (status-aware) + `onStop` (stop saat generating).
5. **Vendor manual**: import base shadcn dari `@/components/ui/*` + `cn()` dari `@/lib/utils`; re-install CLI akan **tanya sebelum overwrite**.
6. **AI SDK v5**: part type `tool-{toolKey}` (bukan `tool-invocation`); gunakan helper `isTextUIPart`, `isReasoningUIPart`, `isToolOrDynamicToolUIPart`, `isDataUIPart` dari `ai@5`.

## Cara Men-vendor Komponen Baru

```bash
npx ai-elements@latest add <nama-komponen>   # mis. tool, confirmation, attachments
# atau: npx shadcn@latest add @ai-elements/<nama>
```
Lalu adaptasi: import `@/components/ui/*` & `@/lib/utils`, ganti `streamdown` → `react-markdown` (bila ada), daftarkan di `AGENTS.md` bila menambah kemampuan baru.

## Referensi

- Docs: https://elements.ai-sdk.dev/docs
- Komponen: https://elements.ai-sdk.dev/components/<slug>
- Manfaat/filosofi: https://elements.ai-sdk.dev/docs/benefits · /usage · /philosophy
- AI SDK UI (framework): lihat skill `mastra-ai-sdk`
