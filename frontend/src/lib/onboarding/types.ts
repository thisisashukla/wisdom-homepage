import type { NarrationSegment } from './listenScript'

/** What /api/start/* and /api/plan/* send the browser. The server's side of it is lib/server/startShared.ts. */
export type { FullDay, PreviewDay } from '@/lib/server/startShared'
import type { FullDay, PreviewDay } from '@/lib/server/startShared'

export type Safety = { kind?: string; message?: string; lines?: { region: string; name: string; contact: string }[] }
export type PlanOutline = { slug: string; title: string; days: { day: number; beat: string }[] }

/** POST /api/start/hook: the plan that fits and its Day 1, read for them. `day1` is the same day sealed, for the calls after it. */
export type HookOut = {
  hook: FullDay | null
  matched: string | null
  plan: PlanOutline | null
  safety: Safety | null
  chosenBy: string | null
  reading: string | null
  noneFits: boolean
  day1: string | null
}
/** POST /api/start/week: how each day begins, and the whole week sealed until they sign in. */
export type WeekOut = { weeks: string[]; preview: PreviewDay[]; sealed: string }

/** The two requests behind "Curating your plan", sent back to back. null: it failed. */
export type Pipeline = { hook: Promise<HookOut | null>; week: Promise<WeekOut | null> }

export type Narration = { url: string; segments: NarrationSegment[]; duration: number }
