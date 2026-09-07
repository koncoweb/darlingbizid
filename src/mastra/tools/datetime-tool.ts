import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const datetimeTool = createTool({
  id: 'datetime',
  description: 'Get the current date and time, or convert between timezones. Returns timezone-aware ISO string.',
  inputSchema: z.object({
    timezone: z.string().optional().describe('Target IANA timezone, e.g. "Asia/Jakarta", "America/New_York". Defaults to system local.'),
  }),
  outputSchema: z.object({
    iso: z.string(),
    unix: z.number(),
    timezone: z.string(),
  }),
  execute: async ({ timezone }) => {
    const now = new Date()
    const tz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone
    let iso: string
    try {
      iso = now.toLocaleString('sv-SE', { timeZone: tz })
        .replace(' ', 'T')
        .replace(/-/g, (m, ...args) => (args[0] ? '-' : m))
      const d = new Date(now.toLocaleString('en-CA', { timeZone: tz }) + ', ' + now.toLocaleTimeString('en-GB', { timeZone: tz, hour12: false }))
      iso = d.toISOString()
    } catch {
      iso = now.toISOString()
    }
    return {
      iso,
      unix: Math.floor(now.getTime() / 1000),
      timezone: tz,
    }
  },
})
