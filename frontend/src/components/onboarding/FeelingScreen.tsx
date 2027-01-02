'use client'

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon'
import { Cta } from './parts'
import { haptic, reducedMotion, tick } from './motion'
import { EMOTIONS, emotionById, emotionForNeed, type Emotion, type NeedId } from '@/lib/onboarding/profile'

/**
 * "How are you feeling today?", a dial of faces (wisdom/app/screens/onboarding/Ob02_GoalScreen.tsx).
 * 21 portraits on a wheel, heavy at the left, light at the right. Swiping, scrolling or dragging turns it: each face that
 * passes the middle ticks, and the middle one's inner voice reads large under it. The room's light follows: indigo on
 * the heavy side, gold on the light side. Arrows step the dial; the words below spin it to their face. A heavy choice
 * answers with a slow ripple, a light one with a small burst of gold. It starts on Lost, in the middle, and Continue wakes
 * only after a choice. The face sizes itself to the screen, so nothing scrolls on a phone.
 */
const N = EMOTIONS.length
const START = Math.max(0, EMOTIONS.findIndex((e) => e.id === 'lost'))
const FIRST_LIGHT = EMOTIONS.findIndex((e) => e.tone === 'light')
const WELCOME = "Whatever it is, it's welcome here."
const PILL_GAP = 6
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
type Via = 'tap' | 'swipe' | 'arrow'

/** The words heavy into light in as few rows as fit, split so the rows come out as even as they can. */
function balanceRows(ws: number[], maxW: number, gap: number): number[][] {
  const n = ws.length
  const span = (a: number, b: number) => { let t = gap * (b - a - 1); for (let i = a; i < b; i++) t += ws[i]; return t }
  let k = 1
  let cur = 0
  ws.forEach((w) => { if (cur > 0 && cur + gap + w > maxW) { k++; cur = w } else cur += (cur > 0 ? gap : 0) + w })
  const avg = (span(0, n) - gap * (k - 1)) / k
  const cost = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(Infinity))
  const from = Array.from({ length: k + 1 }, () => new Array<number>(n + 1).fill(0))
  cost[0][0] = 0
  for (let j = 1; j <= k; j++) for (let i = j; i <= n; i++) for (let p = j - 1; p < i; p++) {
    const w = span(p, i)
    if (cost[j - 1][p] === Infinity || (w > maxW && i - p > 1)) continue
    const c = cost[j - 1][p] + (w - avg) ** 2
    if (c < cost[j][i]) { cost[j][i] = c; from[j][i] = p }
  }
  if (cost[k][n] === Infinity) return [ws.map((_, i) => i)]
  const rows: number[][] = []
  for (let j = k, i = n; j > 0; j--) {
    const p = from[j][i]
    rows.unshift(Array.from({ length: i - p }, (_, t) => p + t))
    i = p
  }
  return rows
}

export default function FeelingScreen({
  initialEmotion,
  initialNeed,
  onPick,
  onDone,
}: {
  initialEmotion?: string
  initialNeed?: NeedId
  /** Every word chosen, however (tracking: the screen keeps only the last one). */
  onPick?: (e: Emotion, via: Via) => void
  onDone: (e: Emotion) => void
}) {
  const initial = (emotionById(initialEmotion) ?? emotionForNeed(initialNeed))?.id
  const startAt = useRef(initial ? EMOTIONS.findIndex((e) => e.id === initial) : START).current
  const [picked, setPicked] = useState<string | undefined>(initial)
  const [index, setIndex] = useState(startAt)
  const [turning, setTurning] = useState(false)
  const [touched, setTouched] = useState(!!initial)
  const [burst, setBurst] = useState<{ n: number; tone: string }>({ n: 0, tone: 'heavy' })
  const [face, setFace] = useState(124)
  const [rows, setRows] = useState<number[][] | null>(null)
  const chosen = emotionById(picked)

  const body = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const pills = useRef<HTMLDivElement>(null)
  const measure = useRef<HTMLDivElement>(null)
  const rail = useRef<HTMLDivElement>(null)
  const faces = useRef<(HTMLButtonElement | null)[]>([])
  const ticks = useRef<(HTMLSpanElement | null)[]>([])
  const at = useRef(startAt)
  const byHand = useRef(false)
  const rest = useRef<ReturnType<typeof setTimeout> | null>(null)
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null)
  const step = face - 16
  const stepRef = useRef(step)
  stepRef.current = step

  // The words in even rows, then the face takes the height that is left.
  useLayoutEffect(() => {
    const layout = () => {
      const ws = Array.from(measure.current?.children ?? []).map((c) => (c as HTMLElement).getBoundingClientRect().width)
      const w = pills.current?.clientWidth ?? 0
      if (w && ws.length === N && ws.every((x) => x > 0)) setRows(balanceRows(ws, w - 1, PILL_GAP))
    }
    layout()
    void document.fonts?.ready.then(layout)
    window.addEventListener('resize', layout)
    return () => window.removeEventListener('resize', layout)
  }, [])
  useLayoutEffect(() => {
    const size = () => {
      if (!body.current || !hero.current || !pills.current) return
      const room = body.current.clientHeight - hero.current.offsetHeight - pills.current.offsetHeight - 36 - 66 - 28
      setFace(Math.round(clamp((room - 16) / 1.09, 84, 140)))
    }
    size()
    window.addEventListener('resize', size)
    return () => window.removeEventListener('resize', size)
  }, [rows])

  /** Everything that follows the dial: each face's size, tilt and height on the arc, the scale, the room's light. */
  const place = () => {
    const el = rail.current
    if (!el) return
    const x = el.scrollLeft / stepRef.current
    const arc = stepRef.current * 0.1
    for (let i = 0; i < N; i++) {
      const d = clamp(i - x, -2, 2)
      const a = Math.abs(d)
      const near = Math.min(a, 1)
      const far = Math.max(0, a - 1)
      const f = faces.current[i]?.firstElementChild as HTMLElement | null
      if (f) {
        f.style.opacity = String(1 - 0.4 * near - 0.3 * far)
        f.style.transform = `translateY(${arc * near + arc * 2 * far}px) rotate(${7 * d}deg) scale(${1 - 0.4 * near - 0.18 * far})`
      }
      const t = ticks.current[i]
      if (t) { t.style.opacity = String(1 - 0.65 * near); t.style.transform = `scaleY(${1.9 - 0.9 * near})` }
    }
    const lit = clamp((x - (FIRST_LIGHT - 1.5)) / 2, 0, 1)
    el.closest<HTMLElement>('.ob-screen')?.style.setProperty('--lit', String(lit))
  }
  useLayoutEffect(() => {
    if (rail.current) rail.current.scrollLeft = at.current * step
    place()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  const choose = (e: Emotion, via: Via) => {
    setTouched(true)
    if (picked === e.id) return
    haptic(e.tone === 'light' ? 12 : 8)
    onPick?.(e, via)
    setPicked(e.id)
    setBurst((b) => ({ n: b.n + 1, tone: e.tone }))
  }
  const goTo = (i: number, via: Via) => {
    byHand.current = false
    choose(EMOTIONS[i], via)
    rail.current?.scrollTo({ left: i * step, behavior: reducedMotion() ? 'auto' : 'smooth' })
  }
  const chooseRef = useRef(choose)
  chooseRef.current = choose

  // Each face that crosses the middle ticks; a turn by hand that comes to rest chooses the face in the middle.
  const onScroll = () => {
    place()
    const i = clamp(Math.round((rail.current?.scrollLeft ?? 0) / step), 0, N - 1)
    if (i !== at.current) {
      at.current = i
      setIndex(i)
      if (byHand.current) tick()
    }
    if (rest.current) clearTimeout(rest.current)
    rest.current = setTimeout(() => {
      if (!byHand.current || drag.current) return
      byHand.current = false
      setTurning(false)
      chooseRef.current(EMOTIONS[at.current], 'swipe')
    }, 160)
  }
  const hold = () => { byHand.current = true; setTouched(true); setTurning(true) }
  useEffect(() => () => { if (rest.current) clearTimeout(rest.current) }, [])

  // A mouse drags the dial as a finger does.
  const onDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !rail.current) return
    drag.current = { x: e.clientX, left: rail.current.scrollLeft, moved: false }
  }
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d || !rail.current) return
      if (!d.moved && Math.abs(e.clientX - d.x) < 5) return
      if (!d.moved) { d.moved = true; hold(); rail.current.classList.add('is-dragging') }
      rail.current.scrollLeft = d.left - (e.clientX - d.x)
    }
    const up = () => {
      const d = drag.current
      if (!d || !rail.current) return
      rail.current.classList.remove('is-dragging')
      setTimeout(() => { drag.current = null }, 0) // after the click this drag must not become
      if (d.moved) rail.current.scrollTo({ left: at.current * stepRef.current, behavior: 'smooth' })
      if (d.moved) setTimeout(() => { if (byHand.current) { byHand.current = false; setTurning(false); chooseRef.current(EMOTIONS[at.current], 'swipe') } }, 260)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
  }, [])

  const live = touched || !!picked
  const shown = turning || !chosen ? EMOTIONS[index] : chosen
  const sparks = useMemo(() => Array.from({ length: 8 }, (_, k) => k), [])
  const pill = (e: Emotion, i: number) => {
    const on = e.id === picked
    return (
      <button
        key={e.id}
        type="button"
        role="radio"
        aria-checked={on}
        aria-label={`${e.label}. ${e.line}`}
        className={`ob-word ob-rise is-${e.tone}${on ? ' is-on' : ''}`}
        style={{ '--d': `${600 + i * 25}ms`, '--dy': '12px' } as React.CSSProperties}
        onClick={() => goTo(i, 'tap')}
      >
        {e.label}
      </button>
    )
  }

  return (
    <>
      <div className={`ob-wash is-heavy${live ? ' is-on' : ''}`} aria-hidden="true" />
      <div className={`ob-wash is-light${live ? ' is-on' : ''}`} aria-hidden="true" />
      <div className="ob-feel" ref={body}>
        <div className="ob-hero" ref={hero}>
          <div className="ob-logo-slot" aria-hidden="true" />
          <h1 className="ob-title ob-rise" style={{ '--d': '0ms' } as React.CSSProperties}>How are you<br /><em>feeling today?</em></h1>
          <p className="ob-sub ob-rise" style={{ '--d': '180ms' } as React.CSSProperties}>Swipe the faces, or tap a word.</p>
        </div>

        <div className="ob-dial-block ob-pop" style={{ '--d': '320ms', '--face': `${face}px` } as React.CSSProperties}>
          <div className="ob-dial" aria-hidden="true">
            <span className="ob-dial-halo is-heavy" />
            <span className="ob-dial-halo is-light" />
            {burst.n > 0 && (burst.tone === 'heavy'
              ? <span key={burst.n} className="ob-dial-ripples"><i /><i /></span>
              : <span key={burst.n} className="ob-dial-sparks">{sparks.map((k) => <i key={k} style={{ '--a': `${k * 45 - 90}deg`, '--r': `${k % 2 ? 34 : 24}px` } as React.CSSProperties} />)}</span>)}
            <div className={`ob-dial-rail${live ? '' : ' is-nudge'}`} ref={rail} onScroll={onScroll} onTouchStart={hold} onWheel={hold} onPointerDown={onDown}>
              {EMOTIONS.map((e, i) => (
                <button key={e.id} type="button" tabIndex={-1} className="ob-dial-face" ref={(el) => { faces.current[i] = el }} onClick={() => { if (!drag.current?.moved) goTo(i, 'tap') }}>
                  <img src={e.art} alt="" width={140} height={140} draggable={false} />
                </button>
              ))}
            </div>
          </div>
          <div className="ob-scale">
            <button type="button" className="is-heavy" aria-label="A heavier feeling" disabled={index === 0} onClick={() => goTo(Math.max(0, at.current - 1), 'arrow')}><Icon name="chevronLeft" weight="bold" size={16} /></button>
            <span className="ob-scale-ticks" aria-hidden="true">{EMOTIONS.map((e, i) => <span key={e.id} className={`is-${e.tone}`} ref={(el) => { ticks.current[i] = el }} />)}</span>
            <button type="button" className="is-light" aria-label="A lighter feeling" disabled={index === N - 1} onClick={() => goTo(Math.min(N - 1, at.current + 1), 'arrow')}><Icon name="chevronRight" weight="bold" size={16} /></button>
          </div>
          <div className={`ob-voice-line is-${shown.tone}`} aria-live="polite">
            <p className="ob-eyebrow">{live ? shown.label : ' '}</p>
            <p>{live ? `“${shown.line}”` : WELCOME}</p>
          </div>
        </div>

        <div className="ob-words" ref={pills} role="radiogroup" aria-label="How are you feeling today?">
          <div className="ob-words-measure" ref={measure} aria-hidden="true">{EMOTIONS.map((e) => <span key={e.id} className="ob-word">{e.label}</span>)}</div>
          {rows?.map((r, k) => <div key={k} className="ob-words-row">{r.map((i) => pill(EMOTIONS[i], i))}</div>)}
        </div>
      </div>
      <Cta disabled={!chosen} delay={960} onClick={() => { if (!chosen) return; haptic(12); onDone(chosen) }}>
        {chosen ? `Feeling ${chosen.label.toLowerCase()}` : 'Continue'}
      </Cta>
    </>
  )
}
