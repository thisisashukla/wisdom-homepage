'use client'

import React, { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Medallions from './Medallions'
import { Cta } from './parts'
import { haptic, reducedMotion } from './motion'
import type { HookOut, Pipeline, WeekOut } from '@/lib/onboarding/types'

/**
 * Curating your plan (wisdom/app/screens/onboarding/Ob05_FindingScreen.tsx). Five steps, each a real piece of work:
 *
 *   1 Reading what you shared          their answers fly into the card
 *   2 Searching 5,000 years of wisdom  the counter climbs to the library's size
 *   3 Finding words for what you feel  waits for Day 1; a shortlist counts down meanwhile
 *   4 Finding someone who felt this    waits for the week's stories
 *   5 Building the way through         Day 1 to Day 7 light up, then a highlight sweeps them until the week is in
 *
 * Both requests were sent from the note screen; the steps only listen. Only the active step is open, its line changing every
 * few seconds in their own words (their feeling, their life stage); a finished one folds to what came back. A long wait
 * offers a breathing circle. Once the week has been building a few seconds they may go on: the days fill in on the next
 * screen. One quiet retry happens before any error is shown.
 */
export type FindChip = { key: string; src?: string; icon?: 'quote'; label: string }
type Status = 'waiting' | 'active' | 'done' | 'failed'

const STEP_MIN = [1400, 1700, 900, 900, 900]
const CHIP_STAGGER = 170
const DAY_PACE = 380
const ROTATE_MS = 2600
const LONG_WAIT = 6500
const EARLY_CTA = 4000
const WEEK_CAP = 62_000
const EXPECT_HOOK = 6000
const WEEK = [0, 1, 2, 3, 4, 5, 6]
const LIBRARY = { verses: 1581, stories: 462 }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const fmt = (n: number) => n.toLocaleString('en-US')
const STAGE_PHRASE: Record<string, string> = {
  studying: 'for someone studying',
  working: 'for your working days',
  own_thing: 'for someone building their own thing',
  raising_kids: 'for a parent',
  caring_parents: 'for someone caring for their parents',
  retired: 'for this season of your life',
}

/** Key words marked **like this** are lifted in the feeling's colour. */
const Lifted = ({ line }: { line: string }) => <>{line.split('**').map((t, k) => (k % 2 ? <b key={k}>{t}</b> : t))}</>

/** The active step's line: holds a few seconds, then gives way to the next. */
function Rotating({ lines }: { lines: string[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (lines.length < 2) return
    const t = setInterval(() => setI((k) => k + 1), ROTATE_MS)
    return () => clearInterval(t)
  }, [lines.length])
  return <span key={i % lines.length} className="ob-step-detail is-rotating"><Lifted line={lines[i % lines.length] ?? ''} /></span>
}

function Breathe() {
  const [inhale, setInhale] = useState(true)
  useEffect(() => {
    const t = setInterval(() => setInhale((x) => !x), 4000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="ob-breathe" role="status" aria-label="While we finish, take a slow breath.">
      <span className="ob-breathe-well"><i /></span>
      <span><b>{reducedMotion() ? 'Take a slow breath' : inhale ? 'Breathe in' : 'Breathe out'}</b><small>While we finish, breathe with the circle.</small></span>
    </div>
  )
}

export default function FindingScreen({
  chips,
  emotion,
  feelingWord,
  situation,
  stages,
  hasNote,
  pipe,
  retry,
  onDone,
}: {
  chips: FindChip[]
  emotion?: string
  feelingWord?: string
  situation?: string
  stages: string[]
  hasNote: boolean
  pipe: Pipeline
  /** Asks again with the same answers, and makes that the request in hand. */
  retry: () => Pipeline
  onDone: (p: { early: boolean }) => void
}) {
  const [status, setStatus] = useState<Status[]>(Array(5).fill('waiting'))
  const [count, setCount] = useState(0)
  const [shortlist, setShortlist] = useState(LIBRARY.verses)
  const [hook, setHook] = useState<HookOut | null>(null)
  const [week, setWeek] = useState<WeekOut | null | undefined>(undefined)
  const [sweeping, setSweeping] = useState(false)
  const [canGo, setCanGo] = useState(false)
  const [ready, setReady] = useState(false)
  const [longWait, setLongWait] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [pulse, setPulse] = useState(0)
  const run = useRef(0)
  const list = useRef<HTMLDivElement>(null)
  const byHand = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  const play = async (first: Pipeline) => {
    const me = ++run.current
    const alive = () => run.current === me
    const motion = !reducedMotion()
    const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(() => { if (alive()) fn() }, ms)) }
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
    const set = (i: number, s: Status) => setStatus((p) => p.map((x, k) => (k === i ? s : x)))
    const finish = (i: number) => { set(i, 'done'); haptic(); setPulse((n) => n + 1) }
    const follow = () => later(() => { if (!byHand.current) list.current?.scrollTo({ top: list.current.scrollHeight, behavior: motion ? 'smooth' : 'auto' }) }, 320)
    const waiting = () => later(() => setLongWait(true), LONG_WAIT)
    let pipeline = first
    clear()
    setStatus(Array(5).fill('waiting')); setCount(0); setHook(null); setWeek(undefined); setSweeping(false); setCanGo(false); setReady(false); setLongWait(false); setRetrying(false)

    await sleep(motion ? 800 : 0)
    if (!alive()) return
    set(0, 'active')
    await sleep(Math.max(STEP_MIN[0], 320 + chips.length * CHIP_STAGGER + 480))
    if (!alive()) return
    finish(0)

    set(1, 'active')
    const t0 = performance.now()
    const climb = () => {
      if (!alive()) return
      const k = Math.min(1, (performance.now() - t0) / (STEP_MIN[1] - 100))
      setCount(Math.round(LIBRARY.verses * (1 - Math.pow(1 - k, 3))))
      if (k < 1) requestAnimationFrame(climb)
    }
    requestAnimationFrame(climb)
    await sleep(STEP_MIN[1])
    if (!alive()) return
    setCount(LIBRARY.verses)
    finish(1)

    set(2, 'active')
    follow()
    waiting()
    const t1 = performance.now()
    const narrow = setInterval(() => {
      const k = Math.min(1, (performance.now() - t1) / EXPECT_HOOK)
      setShortlist(Math.max(9, Math.round(LIBRARY.verses * Math.pow(2, -10 * k))))
    }, 250)
    let [h] = await Promise.all([pipeline.hook, sleep(STEP_MIN[2])])
    if (alive() && !h?.hook && !h?.safety) {
      setRetrying(true)
      pipeline = retry()
      h = await pipeline.hook
      if (alive()) setRetrying(false)
    }
    clearInterval(narrow)
    if (!alive()) return
    setHook(h)
    clear()
    setLongWait(false)
    if (!h?.hook) { set(2, 'failed'); haptic(); setReady(true); setCanGo(true); return }
    finish(2)

    // The week brings both stories, so the last two steps wait on the same answer: the fifth lights its days either way.
    const weekIn = Promise.race([pipeline.week, sleep(WEEK_CAP).then(() => null)])
    set(3, 'active')
    follow()
    waiting()
    const early = await Promise.race([weekIn, sleep(2600).then(() => undefined)])
    await sleep(STEP_MIN[3])
    if (!alive()) return
    if (early !== undefined) setWeek(early)
    finish(3)

    set(4, 'active')
    follow()
    const cascade = motion ? 180 + WEEK.length * DAY_PACE : 0
    later(() => setSweeping(true), cascade)
    later(() => setCanGo(true), EARLY_CTA)
    const [w] = await Promise.all([weekIn, sleep(cascade)])
    if (!alive()) return
    clear()
    setSweeping(false)
    setWeek(w)
    setLongWait(false)
    finish(4)
    haptic(20)
    setReady(true)
    setCanGo(true)
  }
  useEffect(() => {
    void play(pipe)
    return () => { run.current++; timers.current.forEach(clearTimeout) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const failed = status[2] === 'failed'
  const story = week?.preview.find((d) => d.beat === 'story')?.line
  const stagePhrase = stages.map((s) => STAGE_PHRASE[s]).find(Boolean)
  const counts = `**${fmt(count)}** verses  ·  **${fmt(Math.round((count / LIBRARY.verses) * LIBRARY.stories))}** stories`
  const shared = hasNote ? 'Your answers and your own words' : 'Everything you told us'
  const some = (xs: (string | false | null | undefined)[]) => xs.filter((x): x is string => !!x)
  const steps: { title: string; lines: string[]; done: string }[] = [
    { title: 'Reading what you shared', lines: [shared], done: hook?.matched ? `“${hook.matched}”` : shared },
    { title: 'Searching 5,000 years of wisdom', lines: [counts], done: counts },
    {
      title: 'Finding words for what you feel',
      lines: retrying ? ['Still looking. Trying once more'] : some([
        feelingWord ? `A verse that knows feeling **${feelingWord}**` : 'A verse that knows how you feel',
        `Keeping the **${fmt(shortlist)}** that fit you best`,
        hasNote && 'Reading your words closely',
        stagePhrase && `Weighing each one ${stagePhrase}`,
        'Checking the Sanskrit and its meaning',
      ]),
      done: failed ? "We couldn't reach the library. Check your connection and try again." : hook?.hook?.ref ? `Day 1: **${hook.hook.ref}**` : 'Day 1 is ready',
    },
    {
      title: 'Finding someone who felt this',
      lines: ['Searching the Ramayana, the Mahabharata and more', 'One for the middle of your week, one for its end'],
      done: story ? `**“${story}”**` : 'A story for your week',
    },
    {
      title: 'Building the way through',
      lines: some(["Day 2: what's underneath it", 'Then what steadies you, and one thing to do', hook?.plan && `This week: **${hook.plan.title}**`, 'Ordering the days so each one builds on the last']),
      done: week === null ? 'Your days fill in on the next screen' : '**Seven mornings**, one step at a time',
    },
  ]
  const tone = chips.length ? undefined : 'heavy'

  return (
    <>
      <div className="ob-hero">
        <Medallions emotion={emotion} situation={situation} orbit={!ready} pulse={pulse} />
        <h1 className="ob-title" aria-label="Curating your plan.">
          <span className="ob-words-in" aria-hidden="true"><span style={{ '--k': 0 } as React.CSSProperties}>Curating</span></span>
          <em className="ob-words-in" aria-hidden="true">{['your', 'plan.'].map((w, k) => <React.Fragment key={w}><span style={{ '--k': k + 1 } as React.CSSProperties}>{w}</span>{' '}</React.Fragment>)}</em>
        </h1>
      </div>
      <div className={`ob-steps is-five${tone ? ` tone-${tone}` : ''}`} ref={list} aria-live="polite" onTouchStart={() => { byHand.current = true }} onWheel={() => { byHand.current = true }}>
        {steps.map((s, i) => {
          const st = status[i]
          return (
            <div key={i} className={`ob-step ob-card-in is-${st}`} style={{ '--d': `${320 + i * 70}ms` } as React.CSSProperties}>
              {st === 'done' && <span className="ob-step-shine" aria-hidden="true" />}
              <span className="ob-mark" aria-hidden="true">
                <span className="ob-mark-ring" />
                {st === 'active' && <span className="ob-mark-arc" />}
                {st === 'done' && <span className="ob-mark-done"><Icon name="check" weight="bold" size={16} /></span>}
                {st === 'failed' && <span className="ob-mark-done is-failed">!</span>}
              </span>
              <span className="ob-step-words">
                <span className="ob-step-title">{s.title}</span>
                {i === 0 && st === 'active' && chips.length > 0 && (
                  <span className="ob-chips" aria-label={`Your answers: ${chips.map((c) => c.label).filter(Boolean).join(', ')}`}>
                    {chips.map((c, k) => (
                      <span key={c.key} className="ob-chip is-in" style={{ '--d': `${k * CHIP_STAGGER}ms`, '--x': `${((k % 3) - 1) * 24}px`, '--r': `${(k % 2 ? 1 : -1) * 14}deg`, zIndex: k } as React.CSSProperties}>
                        {c.src ? <img src={c.src} alt="" width={36} height={36} /> : <Icon name="quote" size={16} />}
                      </span>
                    ))}
                  </span>
                )}
                {i === 4 && (st === 'active' || st === 'done') && (
                  <span className={`ob-find-days${sweeping ? ' is-sweeping' : ''}`} aria-hidden="true">
                    {WEEK.map((k) => (
                      <span key={k} className="ob-find-slot">
                        <span className={`ob-find-day${k === 2 || k === 6 ? ' is-story' : ''}`} style={{ '--d': `${180 + k * DAY_PACE}ms`, '--k': k } as React.CSSProperties}><i>Day</i><b>{k + 1}</b></span>
                      </span>
                    ))}
                  </span>
                )}
                {st === 'active' && <Rotating lines={s.lines} />}
                {(st === 'done' || st === 'failed') && <span className="ob-step-detail"><Lifted line={s.done} /></span>}
              </span>
            </div>
          )
        })}
      </div>
      <div className="ob-find-foot">
        {canGo ? (
          <Cta onClick={() => { if (failed) { void play(retry()); return } run.current++; onDone({ early: !ready }) }}>{failed ? 'Try again' : 'Show me my plan'}</Cta>
        ) : longWait ? <Breathe /> : null}
      </div>
    </>
  )
}
