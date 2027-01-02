'use client'

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { D, EASE, haptic, reducedMotion } from './motion'
import { LOGO_SPLASH } from '@/lib/onboarding/profile'

/**
 * Welcome (wisdom/app/screens/onboarding/Ob01_SplashScreen.tsx): "Starts where you are. Walks you through it." The logo on
 * its own yellow field, then it rises to its place as the field clears and the words light in its wake. A deck of three
 * cards shows the shape of a week: a worry in the reader's words steps down, Day 1 is Arjuna saying how it feels, and a gold
 * thread runs on to Day 5, where Krishna answers. So the first verse of their own plan is expected to see them, and the
 * answer to come as the week goes on. It opens on the card for this time of day; a swipe turns it.
 */
type Step = { day: string; who: string; sanskrit: string; english: string; ref: string }
const PAIRS: readonly { when: string; worry: string; seen: Step; answer: Step }[] = [
  {
    when: 'Morning', worry: "I can't get over my addictions.",
    seen: { day: 'Day 1', who: 'Arjuna', sanskrit: 'अनिच्छन्नपि वार्ष्णेय बलादिव नियोजितः', english: 'Even unwilling, as if driven by force.', ref: 'BG 3.36' },
    answer: { day: 'Day 5', who: 'Krishna', sanskrit: 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत्', english: 'Raise yourself by yourself. Do not let yourself sink.', ref: 'BG 6.5' },
  },
  {
    when: 'Afternoon', worry: "I'm too worried that I'll fail.",
    seen: { day: 'Day 1', who: 'Arjuna', sanskrit: 'सीदन्ति मम गात्राणि मुखं च परिशुष्यति', english: 'My limbs give way, my mouth runs dry.', ref: 'BG 1.29' },
    answer: { day: 'Day 5', who: 'Krishna', sanskrit: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन', english: 'The work is yours. The result never was.', ref: 'BG 2.47' },
  },
  {
    when: 'Tonight', worry: "I can't switch my mind off.",
    seen: { day: 'Day 1', who: 'Arjuna', sanskrit: 'चञ्चलं हि मनः कृष्ण', english: 'The mind is restless, Krishna.', ref: 'BG 6.34' },
    answer: { day: 'Day 5', who: 'Krishna', sanskrit: 'अभ्यासेन तु कौन्तेय वैराग्येण च गृह्यते', english: 'With practice and letting go, it is held.', ref: 'BG 6.35' },
  },
]
// 4 am to noon morning, noon to 5 pm afternoon, else tonight.
const pairForNow = () => {
  const h = new Date().getHours()
  return h >= 4 && h < 12 ? 0 : h >= 12 && h < 17 ? 1 : 2
}
const SETTLED = 15 / 24 // the worry steps down to small, so the week can open under it
const SWIPE = 64

const B = D.breath
const later = (bag: ReturnType<typeof setTimeout>[], fn: () => void, ms: number) => bag.push(setTimeout(fn, ms))

export default function SplashScreen({
  logoTarget,
  onLanded,
  onBegin,
  onHaveAccount,
}: {
  logoTarget: () => DOMRect | null
  onLanded: () => void
  onBegin: () => void
  onHaveAccount: () => void
}) {
  const [phase, setPhase] = useState<'field' | 'flight' | 'lit'>('field')
  const START = useRef(pairForNow()).current
  const [front, setFront] = useState(START)
  const [slots, setSlots] = useState(() => [0, 1, 2].map((i) => (i - START + 3) % 3))
  const [dropping, setDropping] = useState<number | null>(null)
  const [beat, setBeat] = useState([0, 0, 0]) // 0 waiting · 1 the worry, word by word · 2 it steps down · 3 Day 1 · 4 the thread · 5 Day 5
  const [deckIn, setDeckIn] = useState(false)
  const [floor, setFloor] = useState(false)
  const [dims, setDims] = useState<{ short: number; full: number; worry: number[] }>({ short: 0, full: 0, worry: [0, 0, 0] })
  const splashLogo = useRef<HTMLImageElement>(null)
  const field = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLDivElement | null)[]>([])
  const worries = useRef<(HTMLParagraphElement | null)[]>([])
  const frontRef = useRef(START)
  const turning = useRef(false)
  const down = useRef<number | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const alive = useRef(true)

  // Cards are worry-high, then week-high; every card takes the tallest, so the deck never jumps.
  useLayoutEffect(() => {
    const measure = () => {
      const worry = worries.current.map((w) => w?.offsetHeight ?? 0)
      const full = Math.max(...cards.current.map((c, i) => ((c?.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0) - worry[i] * (1 - SETTLED))) + 36
      const short = Math.max(...worries.current.map((w) => (w ? w.offsetTop + w.offsetHeight : 0))) + 36
      if (full > 36) setDims({ short, full, worry })
    }
    measure()
    void document.fonts?.ready.then(measure)
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const setCardBeat = (c: number, b: number) => setBeat((p) => p.map((x, i) => (i === c ? b : x)))

  const playCard = (c: number, first: boolean) => {
    if (!alive.current) return
    const t = timers.current
    setCardBeat(c, 1)
    let at = D.slow + D.instant + D.fast * 2
    later(t, () => { setCardBeat(c, 2); haptic(6) }, at)
    if (first) later(t, () => setFloor(true), at)
    at += D.normal
    later(t, () => setCardBeat(c, 3), at)
    at += D.normal + B
    later(t, () => setCardBeat(c, 4), at)
    at += D.slow
    later(t, () => setCardBeat(c, 5), at)
    later(t, () => turnDeck(c), at + D.normal + B * 2)
  }

  const turnDeck = (f: number) => {
    if (!alive.current || turning.current) return
    turning.current = true
    timers.current.forEach(clearTimeout)
    timers.current.length = 0
    const next = (f + 1) % 3
    const back = (f + 2) % 3
    setFloor(true)
    setDropping(f)
    later(timers.current, () => setSlots((s) => s.map((x, i) => (i === next ? 0 : i === back ? 1 : x))), D.instant)
    later(timers.current, () => {
      setCardBeat(f, 0)
      setSlots((s) => s.map((x, i) => (i === f ? 2 : x)))
      setDropping(null)
      setFront(next)
      frontRef.current = next
      turning.current = false
      playCard(next, false)
    }, D.slow)
  }

  useEffect(() => {
    alive.current = true
    const t = timers.current
    if (reducedMotion()) {
      setPhase('lit')
      onLanded()
      setDeckIn(true)
      setBeat([0, 1, 2].map((i) => (i === START ? 5 : 0)))
      setFloor(true)
      return () => { alive.current = false; t.forEach(clearTimeout) }
    }
    later(t, () => {
      const target = logoTarget()
      const me = splashLogo.current
      if (!target || !me) return
      const from = me.getBoundingClientRect()
      const dx = target.left + target.width / 2 - (from.left + from.width / 2)
      const dy = target.top + target.height / 2 - (from.top + from.height / 2)
      setPhase('flight')
      me.animate(
        [{ transform: 'translate(0,0) scale(2.25)' }, { transform: `translate(${dx}px, ${dy}px) scale(1)` }],
        { duration: B * 1.3, easing: EASE.premium, fill: 'forwards' },
      )
      field.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: B, delay: D.slow, easing: EASE.calm, fill: 'forwards' })
      later(t, () => {
        onLanded()
        setPhase('lit')
        setDeckIn(true)
        later(t, () => playCard(START, true), D.normal)
      }, B * 1.3)
    }, B * 1.6)
    return () => { alive.current = false; t.forEach(clearTimeout) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      <div className={`ob-hero ob-splash-hero is-${phase}`}>
        <div className="ob-logo-slot" aria-hidden="true" />
        <h1 className="ob-title">
          <span className="ob-lit" style={{ '--d': `${B}ms`, '--t': `${B * 1.4 * 0.45}ms` } as React.CSSProperties}>One Gita verse a day,</span>
          <em className="ob-lit" style={{ '--d': `${B + B * 1.4 * 0.2}ms`, '--t': `${B * 1.4 * 0.5}ms` } as React.CSSProperties}>tuned to your life.</em>
        </h1>
        <p className="ob-sub ob-lit" style={{ '--d': `${B + B * 1.4 * 0.5}ms`, '--t': `${B * 1.4 * 0.5}ms` } as React.CSSProperties}>
          Starts where you are. Walks you through it.
        </p>
      </div>

      <div className="ob-deck-zone">
        <div
          className={`ob-deck${deckIn ? ' is-in' : ''}`}
          style={{ height: dims.full ? dims.full + 28 : undefined }}
          aria-label={`${PAIRS[front].when}. ${PAIRS[front].worry} Day 1, Arjuna: ${PAIRS[front].seen.english} ${PAIRS[front].seen.ref}. Day 5, Krishna: ${PAIRS[front].answer.english} ${PAIRS[front].answer.ref}.`}
          role="img"
          onPointerDown={(e) => { down.current = e.clientX }}
          onPointerUp={(e) => { if (down.current !== null && Math.abs(e.clientX - down.current) > SWIPE) turnDeck(frontRef.current); down.current = null }}
          onPointerCancel={() => { down.current = null }}
        >
          {PAIRS.map((card, i) => (
            <div
              key={i}
              ref={(el) => { cards.current[i] = el }}
              className={`ob-deck-card slot-${slots[i]}${dropping === i ? ' is-dropping' : ''}${beat[i] >= 2 ? ' is-settled' : ''}`}
              style={{ height: dims.full ? (beat[front] >= 2 && dropping === null ? dims.full : dropping === i ? dims.full : dims.short) : undefined, zIndex: dropping === i ? 20 : 10 - slots[i] }}
              aria-hidden="true"
            >
              <div>
                <p className="ob-card-when">{card.when}</p>
                <p className={`ob-worry${beat[i] >= 1 ? ' is-in' : ''}`} ref={(el) => { worries.current[i] = el }} style={beat[i] >= 2 ? { marginBottom: -dims.worry[i] * (1 - SETTLED) } : undefined}>
                  {`“${card.worry}”`.split(' ').map((w, k) => <React.Fragment key={k}><span style={{ '--k': k } as React.CSSProperties}>{w}</span>{' '}</React.Fragment>)}
                </p>
                {[card.seen, card.answer].map((st, k) => (
                  <React.Fragment key={st.day}>
                    {k === 1 && <i className={`ob-deck-thread${beat[i] >= 4 ? ' is-in' : ''}`} />}
                    <div className={`ob-deck-step${k ? ' is-answer' : ''}${beat[i] >= (k ? 5 : 3) ? ' is-in' : ''}`}>
                      <small>{st.day} · {st.who} · {st.ref}</small>
                      <b lang="sa">{st.sanskrit}</b>
                      <em>{st.english}</em>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={`ob-foot ob-splash-floor${floor ? ' is-in' : ''}`}>
        <button type="button" className="ob-cta" onClick={() => { haptic(12); onBegin() }}>
          <span className="ob-cta-live" aria-hidden="true" />
          <span className="ob-cta-label">Get started</span>
        </button>
        <button type="button" className="ob-text-link" onClick={onHaveAccount}>I already have an account</button>
      </div>

      {phase !== 'lit' && (
        <div className="ob-splash" aria-hidden="true">
          <div className="ob-splash-field" ref={field} />
          <div className={`ob-splash-centre${phase === 'flight' ? ' is-flying' : ''}`}>
            <span className="ob-ripple" />
            <span className="ob-ripple is-2" />
            <span className="ob-ripple is-3" />
            <img ref={splashLogo} src={LOGO_SPLASH} alt="" width={48} height={48} className="ob-splash-logo" />
          </div>
        </div>
      )}
    </>
  )
}
