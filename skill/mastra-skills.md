---
name: mastra-skills
description: Panduan membuat dan memuat Agent Skills (instruksi reusable) di Mastra (Open Source). Mencakup createSkill, inline skills, filesystem path skills, dynamic skills, merging workspace skills, dan akses programatik. Gunakan saat mengajarkan agent tugas spesifik lewat instruksi reusable yang mengikuti Agent Skills spec.
version: 1.0.0
license: MIT
---

# Mastra Skills — Skill

Panduan membuat & memuat **Agent Skills** di Mastra. Sumber: https://mastra.ai/docs/skills

## Konsep

Skills adalah instruksi reusable yang mengajarkan agent cara mengerjakan tugas spesifik. Mengikuti [Agent Skills spec](https://agentskills.io).

- **Agent-level skills** — milik satu agent, didefinisikan di kode (tanpa workspace), per-request resolution.
- **Workspace skills** — ditemukan dari filesystem, dibagikan semua agent yang memakai workspace tsb.

## Kapan Pakai Agent-Level Skills

- Agent mandiri tanpa workspace.
- Skill didefinisikan di kode, tanpa filesystem discovery.
- Membangun package/library berisi kemampuan agent.
- Butuh per-request skill resolution berdasarkan konteks.

> Untuk discovery berbasis filesystem di seluruh project, pakai [workspace skills](https://mastra.ai/docs/sandbox/skills).

## Quickstart

```typescript
import { Agent } from '@mastra/core/agent'
import { createSkill } from '@mastra/core/skills'

const codeReview = createSkill({
  name: 'code-review',
  description: 'Use when reviewing code changes.',
  instructions: `
    When reviewing code:
    1. Check for correctness and edge cases
    2. Verify style consistency
    3. Look for potential bugs
  `,
})

export const reviewer = new Agent({
  id: 'reviewer',
  model: 'openai/gpt-5.6-sol',
  instructions: 'You are a code review assistant.',
  skills: [codeReview],
})
```

Agent otomatis mendapat tool `skill`, `skill_read`, dan `skill_search` untuk discover & load skill saat percakapan.

## Inline Skills (`createSkill`)

```typescript
import { createSkill } from '@mastra/core/skills'

export const releaseChecklist = createSkill({
  name: 'release-checklist',
  description: 'Use when preparing a release.',
  instructions: `## Release Checklist\n1. Run tests\n2. Update CHANGELOG\n3. Bump version\n4. Create git tag`,
  references: {
    'changelog-format.md': '# Changelog Format\nUse Keep a Changelog...',
  },
})
```

`references` membundle dokumen pendukung yang bisa dibaca agent lewat `skill_read` (seperti `references/` di filesystem skill).

## Filesystem Path Skills

Point ke direktori skill di disk tanpa workspace:

```typescript
export const agent = new Agent({
  id: 'my-agent',
  model: 'openai/gpt-5.6-sol',
  skills: [
    './skills/code-review',        // path ke direktori SKILL.md
    './skills/testing',
    createSkill({ /* ... */ }),    // inline skill (bisa campur)
  ],
})
```

Filesystem path memakai `LocalSkillSource` (membaca `SKILL.md`, format sama dengan workspace skills).

## Dynamic Skills (per-request)

```typescript
export const agent = new Agent({
  id: 'dynamic-agent',
  model: 'openai/gpt-5.6-sol',
  skills: ({ requestContext }) => {
    const role = requestContext.get('userRole')
    return role === 'developer' ? [devSkill] : [supportSkill]
  },
})
```

- Resolver menerima `{ requestContext, tracingContext }`, mengembalikan `SkillInput[]` atau `Promise<SkillInput[]>`.
- Berjalan sekali per `RequestContext` (di dalam span `resolve-skills`).
- Jaga agar cepat; guard `tracingContext?.currentSpan` (undefined pada metadata read seperti `listSkills()`).

## Merging dengan Workspace Skills

Agent dengan `skills` + workspace skills → merge; agent-level menang saat nama bentrok:

```typescript
const workspace = new Workspace({
  filesystem: new LocalFilesystem({ basePath: './workspace' }),
  skills: ['skills'],   // menyediakan skill "code-review"
})

const customReview = createSkill({ name: 'code-review', /* ... */ })

export const reviewer = new Agent({
  workspace,
  skills: [customReview],   // agent-level "code-review" menang
})
```

## Akses Programatik

```typescript
const skill = await reviewer.getSkill('code-review')   // by name
const allSkills = await reviewer.listSkills()           // semua meta (name, description)
```

## Catatan Open Source

- `createSkill` + `LocalSkillSource` murni `@mastra/core` (Open Source).
- Skills didefinisikan di kode / filesystem lokal — tidak butuh platform cloud.
- Hindari platform/cloud skill hosting kecuali diminta.

## Referensi

- Overview: https://mastra.ai/docs/skills
- Workspace skills: https://mastra.ai/docs/sandbox/skills
- `createSkill()`: https://mastra.ai/reference/agents/createSkill
- `.getSkill()`: https://mastra.ai/reference/agents/getSkill
- `.listSkills()`: https://mastra.ai/reference/agents/listSkills
- Agent Skills spec: https://agentskills.io
