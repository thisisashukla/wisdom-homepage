import { BACKEND_TIMEOUT, BACKEND_URL, backendPost } from '@/lib/server/backend'
import type { NarrationSegment } from '@/lib/onboarding/listenScript'
import type { FullDay } from '@/lib/server/startShared'

/**
 * "Listen" on a plan day, as the app asks for it (wisdom/app/services/NarrationService.ts, listen_v 2): the day told as
 * one story for this person, the verse recited inside it. Written and voiced by the backend on first ask, then cached.
 * Without their yes to the AI: a plain reading of the verse, with nothing about them in the request.
 */
export type Narration = { url: string; segments: NarrationSegment[]; duration: number }
export type Listener = { age: string | null; stages: string[]; feeling: string | null; situation: string | null; note: string | null; ai: boolean }

const clip = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null)

export async function narrate(d: FullDay, who: Listener, previous: string[]): Promise<Narration | null> {
  if (!d.id) return null
  const story = d.beat === 'story'
  const out = await backendPost<{ url?: string; segments?: NarrationSegment[]; duration?: number }>(
    '/narration',
    {
      verse_id: story ? null : d.id,
      story_id: story ? d.id : null,
      meaning: story ? null : clip(d.meaning, 900),
      beat: d.beat,
      week: 1,
      ...(d.plan ? { plan: d.plan, day: d.day } : {}),
      listen_v: 2,
      previous: previous.slice(-13),
      ...(who.ai
        ? { ai: true, for_you: clip(d.forYou, 900), age: who.age, stages: who.stages, feeling: who.feeling, situation: who.situation, note: who.note }
        : { ai: false }),
    },
    BACKEND_TIMEOUT.narration,
  )
  if (!out.url) return null
  return {
    url: out.url.startsWith('http') ? out.url : `${BACKEND_URL}${out.url}`,
    segments: (out.segments ?? []).filter((s) => s && typeof s.text === 'string').map((s) => ({ kind: s.kind, text: s.text })),
    duration: Number(out.duration) > 0 ? Number(out.duration) : 0,
  }
}
