'use client'

import React, { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import Medallions from './Medallions'
import Veiled from './Veiled'
import { Cta } from './parts'
import { haptic, reducedMotion } from './motion'
import { beatLine, lastStoryDay, PLAN_OVER_CTA, PLAN_SUB, PLAN_THEN } from '@/lib/onboarding/arcCopy'
import { devaSegments } from '@/lib/onboarding/devaLines'
import type { FullDay, PlanOutline, PreviewDay } from '@/lib/onboarding/types'

/**
 * Your first week (wisdom/app/screens/onboarding/Ob07_PlanScreen.tsx), straight after "Curating your plan": a gold thread
 * through seven days, each led by what it is for (a verse that knows this feeling, what's underneath it, someone who stood
 * where you stand, what steadies you, one thing to do, how they found their way through). Each day shows its verse's opening
 * line in the original and where it is from; only today shows the start of its English, under glass. Stories are on plum.
 * The list moves itself to the end, waiting on each day while its purpose is drawn; a touch hands it over. The
 * button wakes once the whole week has been seen.
 */
const SHAPE = ['hook', 'diagnose', 'story', 'steady', 'steady', 'act', 'story']
const STAGGER = 140
const SEAL_DELAY = 420
const SCROLL_SPEED = 200
const ROLE_HOLD = 960
const LAST = 6
// Today, Tomorrow, then the day's number: a day opens the morning after the one before, so weekdays would promise too much.
const dayName = (k: number) => (k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : `Day ${k + 1}`)

/** What the day is for: its words rise one by one and a gold stroke runs under them. */
const Role = ({ text }: { text: string }) => (
  <p className="ob-role"><i aria-hidden="true" /><span className="ob-words-in">{text.split(' ').map((w, k) => <React.Fragment key={k}><span style={{ '--k': k } as React.CSSProperties}>{w}</span>{' '}</React.Fragment>)}</span></p>
)

export default function WeekScreen({
  preview,
  outline,
  hook,
  emotion,
  situation,
  failed,
  onRetry,
  onDone,
}: {
  preview: PreviewDay[] | null
  outline: PlanOutline | null
  hook: FullDay | null
  emotion?: string
  situation?: string
  /** The week did not come: offer to ask again. */
  failed: boolean
  onRetry: () => void
  onDone: (p: { byHand: boolean }) => void
}) {
  const still = reducedMotion()
  const days = SHAPE.map((_, k) => preview?.find((d) => d.day === k + 1) ?? null)
  const beats = SHAPE.map((b, k) => days[k]?.beat ?? outline?.days.find((d) => d.day === k + 1)?.beat ?? b)
  const closing = lastStoryDay(beats.map((beat, k) => ({ day: k + 1, beat })))
  const texts = Array.from(new Set([hook?.text, ...days.map((d) => d?.text)].filter((t): t is string => !!t))).slice(0, 3)
  // A situation with no reviewed plan is titled with its own sentence ("I'm anxious about…"), which reads badly after "Your week for".
  const raw = (outline?.title ?? '').trim()
  const name = /^(i|i'm|i've|my|how do i|should i)\b/i.test(raw) ? '' : raw
  const title = name ? name.split(' ') : ['how', 'you', 'feel.']

  const [shown, setShown] = useState<boolean[]>(() => SHAPE.map(() => still))
  const [sealed, setSealed] = useState<boolean[]>(() => SHAPE.map(() => still))
  const [thread, setThread] = useState(still ? 1 : 0)
  const [atEnd, setAtEnd] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const steps = useRef<(HTMLDivElement | null)[]>([])
  const nextAt = useRef(0)
  const queued = useRef<boolean[]>(SHAPE.map(() => still))
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const auto = useRef({ on: false, raf: 0, holdUntil: 0 })
  const byHand = useRef(false)
  const ready = useRef(still)
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)) }

  const reveal = (k: number) => {
    if (queued.current[k]) return
    queued.current[k] = true
    const now = Date.now()
    const wait = Math.max(0, nextAt.current - now) + (k === LAST ? STAGGER * 0.6 : 0)
    nextAt.current = now + wait + STAGGER
    auto.current.holdUntil = Math.max(auto.current.holdUntil, now + wait + ROLE_HOLD)
    later(() => {
      const top = steps.current[k]?.offsetTop ?? 0
      const end = steps.current[LAST]?.offsetTop ?? 1
      setThread((t) => Math.max(t, Math.min(1, top / Math.max(1, end))))
      setShown((s) => s.map((x, i) => (i === k ? true : x)))
      later(() => {
        setSealed((s) => s.map((x, i) => (i === k ? true : x)))
        haptic(k === LAST ? 12 : 4)
      }, SEAL_DELAY + (k === 0 ? 0 : 180))
    }, wait)
  }
  const check = () => {
    const sc = scroller.current
    if (!sc || !ready.current) return
    const bottom = sc.getBoundingClientRect().bottom
    for (let k = 0; k < SHAPE.length; k++) {
      if (queued.current[k]) continue
      const el = steps.current[k]
      if (!el || el.getBoundingClientRect().top + 64 >= bottom) break
      reveal(k)
    }
    if (sc.scrollTop >= sc.scrollHeight - sc.clientHeight - 8) setAtEnd(true)
  }
  const stopAuto = () => { auto.current.on = false; cancelAnimationFrame(auto.current.raf) }
  const takeOver = () => { byHand.current = true; stopAuto() }
  useEffect(() => {
    if (still) { check(); return }
    const START = 800
    later(() => { ready.current = true; check() }, START)
    later(() => {
      const sc = scroller.current
      if (!sc || byHand.current) return
      auto.current.on = true
      let last = 0
      let y = sc.scrollTop
      const frame = (t: number) => {
        if (!auto.current.on) return
        const dt = last ? Math.min(0.05, (t - last) / 1000) : 0
        last = t
        if (Date.now() >= auto.current.holdUntil) {
          const max = sc.scrollHeight - sc.clientHeight
          y = Math.min(max, y + SCROLL_SPEED * dt)
          sc.scrollTop = y
          check()
          if (y >= max && queued.current[LAST]) { auto.current.on = false; return }
        }
        auto.current.raf = requestAnimationFrame(frame)
      }
      auto.current.raf = requestAnimationFrame(frame)
    }, START + STAGGER * 3)
    return () => { stopAuto(); timers.current.forEach(clearTimeout); timers.current = [] }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <div className="ob-scroll" ref={scroller} onScroll={check} onPointerDown={takeOver} onWheel={takeOver} onTouchStart={takeOver} tabIndex={0} aria-label="Your week" onKeyDown={takeOver}>
        <div className="ob-hero">
          <Medallions emotion={emotion} situation={situation} />
          <h1 className="ob-title" aria-label={`Your week for ${title.join(' ')}`}>
            <span className="ob-words-in" aria-hidden="true">{['Your', 'week', 'for'].map((w, k) => <React.Fragment key={w}><span style={{ '--k': k } as React.CSSProperties}>{w}</span>{' '}</React.Fragment>)}</span>
            <em className="ob-words-in" aria-hidden="true">{title.map((w, k) => <React.Fragment key={k}><span style={{ '--k': k + 3 } as React.CSSProperties}>{w}</span>{' '}</React.Fragment>)}</em>
          </h1>
          {texts.length > 0 && <p className="ob-sources ob-rise" style={{ '--d': '660ms' } as React.CSSProperties}>{texts.map((t) => <span key={t}>{t}</span>)}</p>}
          <p className="ob-sub ob-rise" style={{ '--d': '660ms' } as React.CSSProperties}>{PLAN_SUB}</p>
        </div>
        <div className="ob-timeline">
          <span className="ob-thread-line" style={{ transform: `scaleY(${thread})` }} aria-hidden="true" />
          {SHAPE.map((_, k) => {
            const d = days[k]
            const today = k === 0
            const isStory = beats[k] === 'story'
            const role = beatLine(beats[k], 'struggle', k + 1 === closing)
            const deva = today ? devaSegments(hook?.sanskrit)[0] ?? null : d?.deva ?? null
            const text = today ? hook?.line ?? null : d?.line ?? null
            const ref = today ? hook?.ref ?? null : d?.ref ?? null
            return (
              <div key={k} className={`ob-day${shown[k] ? ' is-in' : ''}${sealed[k] ? ' is-sealed' : ''}`} ref={(el) => { steps.current[k] = el }} style={{ '--tilt': `${(k % 2 ? -1 : 1) * (isStory ? 2 : 1.5)}deg` } as React.CSSProperties}>
                <div className="ob-day-row">
                  <span className={`ob-day-node${today ? ' is-next' : ''}${isStory ? ' is-story' : ''}`} aria-hidden="true" />
                  <div className={`ob-day-card${today ? ' is-today' : ''}${isStory ? ' is-story' : ''}`} role="group" aria-label={`${dayName(k)}. ${role}.${isStory && text ? ` ${text}.` : ''} ${today ? 'Ready to reveal.' : 'Opens on its morning.'}`}>
                    <div className="ob-day-head" aria-hidden="true">
                      <b>{dayName(k)}</b>
                      <i />
                      <span className="ob-stamp">{today ? <em>Ready</em> : <span className="ob-lock"><Icon name="lock" size={13} /></span>}</span>
                    </div>
                    <div aria-hidden="true">
                      <Role text={role} />
                      <div className="ob-day-rest">
                        {isStory
                          ? text ? <p className="ob-day-line">{text}</p> : <span className="ob-pending" />
                          : deva ? <p className="ob-day-deva" lang="sa">{deva}</p> : !text && <span className="ob-pending" />}
                        {today && text && <Veiled text={text} on={sealed[k]} className="ob-day-line" />}
                        {!today && !isStory && !deva && text && <Veiled text={text} on={sealed[k]} className="ob-day-line" />}
                        {ref && <p className="ob-day-ref">{ref}</p>}
                      </div>
                    </div>
                  </div>
                </div>
                {today && (
                  <p className={`ob-rule-line${shown[1] ? ' is-in' : ''}`}><Icon name="sparkle" size={14} /><span>One opens each morning.</span></p>
                )}
                {k === LAST && (
                  <p className="ob-payoff"><Icon name="lotus" weight="duotone" size={16} /><span><b>{PLAN_THEN.when}</b> {PLAN_THEN.line}</span></p>
                )}
              </div>
            )
          })}
        </div>
        {failed && (
          <p className="ob-week-retry" role="status">Your later days haven&apos;t come through yet. <button type="button" onClick={onRetry}>Ask again</button></p>
        )}
      </div>
      <p className={`ob-over-cta${atEnd ? ' is-in' : ''}`}>{PLAN_OVER_CTA}</p>
      <Cta delay={1100} disabled={!atEnd} onClick={() => { stopAuto(); haptic(12); onDone({ byHand: byHand.current }) }}>Reveal my first verse</Cta>
    </>
  )
}
