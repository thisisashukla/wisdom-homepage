'use client'

/**
 * Watches how a reader uses the page and, at the right moment, brings up one thing they are likely to want
 * (rules and limits: lib/offers.ts). Mount once per page, with <OfferSlot /> wherever an offer may appear.
 *
 *   <Offers surface="chapter" lang="hi" data={{ reels: { chapter: 1 }, listen: sessions }} />
 *
 * It reads the page through three attributes, so pages stay server components:
 *   data-offer-item   a list item the reader can scroll past (verse row, chapter card, line)
 *   data-offer-slot   an empty place (OfferSlot); its value is the verse next to it
 *   data-offer-read   the explanation of the verse
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EVENTS, trackEvent } from '@/lib/mixpanel'
import type { Locale } from '@/lib/locale'
import { startEngagedClock } from '@/lib/analytics/engagedClock'
import { readResume } from '@/lib/listen'
import { reelsMemory } from '@/lib/reels'
import { countVerseOpened, LINE_COPIED_EVENT, offerClosed, offerSeen, offerTaken, offerUsed, pickOffer, type Behaviour, type OfferId, type Signal, type Surface } from '@/lib/offers'
import { CARDS, type OfferData } from './OfferCard'
import { offersCopy } from './copy'
import './offers.css'

type Placed = { offer: OfferId; signal: Signal; taste: boolean; el: HTMLElement; at: number | null; slot: number; engagedSec: number }

/** A slot is filled only when its place is at least this far below the screen. */
const BELOW = 16

const likes = (data: OfferData) => (id: OfferId) =>
  offerUsed(id) ||
  (id === 'reels' && !!data.reels && (reelsMemory(data.reels.chapter).seen?.length ?? 0) > 0) ||
  (id === 'listen' && readResume() !== null)

/** Where a slot would open. An empty slot has no box, so measure what stands before it. */
const placeOf = (slot: HTMLElement) => (slot.previousElementSibling ?? slot.parentElement ?? slot).getBoundingClientRect().bottom

export default function Offers({ surface, lang, data, verse }: { surface: Surface; lang: Locale; data: OfferData; verse?: { chapter: number; verse: number } }) {
  const [placed, setPlaced] = useState<Placed[]>([])
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const shown = useRef<OfferId[]>([])
  const fired = useRef<Signal[]>([])
  const props = useRef(data)
  props.current = data

  useEffect(() => {
    const b: Behaviour = { engagedSec: 0, passed: 0, readMeaning: false, heard: false, copied: false, versesOpened: verse ? countVerseOpened(`${verse.chapter}.${verse.verse}`) : 0 }
    const has = (Object.keys(props.current) as OfferId[]).filter((id) => {
      const v = props.current[id]
      return Array.isArray(v) ? v.length > 0 : !!v
    })
    if (!has.length) return
    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-offer-item]'))
    const slots = Array.from(document.querySelectorAll<HTMLElement>('[data-offer-slot]'))
    const reading = document.querySelector<HTMLElement>('[data-offer-read]')
    const filled = new Set<HTMLElement>()

    const look = () => {
      b.passed = 0
      for (const el of items) {
        if (el.getBoundingClientRect().bottom < 0) b.passed += 1
      }
      if (reading && !b.readMeaning) b.readMeaning = window.scrollY > 0 && reading.getBoundingClientRect().top < window.innerHeight * 0.7
      const next = pickOffer(surface, b, { has, shown: shown.current, fired: fired.current, likes: likes(props.current) })
      if (!next) return
      const i = slots.findIndex((s) => !filled.has(s) && placeOf(s) > window.innerHeight + BELOW)
      if (i < 0) return
      const el = slots[i]
      filled.add(el)
      shown.current = [...shown.current, next.offer]
      fired.current = [...fired.current, next.signal]
      const at = Number(el.dataset.offerSlot) || verse?.verse || null
      setPlaced((p) => [...p, { ...next, el, at, slot: i + 1, engagedSec: b.engagedSec }])
    }

    let timer = 0
    const soon = () => {
      if (!timer) timer = window.setTimeout(() => { timer = 0; look() }, 200)
    }
    const onEnded = () => { b.heard = true; soon() }
    const onCopied = (e: Event) => {
      b.copied = true
      setCopiedId((e as CustomEvent<{ id?: string }>).detail?.id ?? null)
      soon()
    }
    const clock = startEngagedClock((sec) => { b.engagedSec = sec; soon() })
    window.addEventListener('scroll', soon, { passive: true })
    document.addEventListener('ended', onEnded, true)
    window.addEventListener(LINE_COPIED_EVENT, onCopied)
    return () => {
      clock.stop()
      window.clearTimeout(timer)
      window.removeEventListener('scroll', soon)
      document.removeEventListener('ended', onEnded, true)
      window.removeEventListener(LINE_COPIED_EVENT, onCopied)
    }
    // One page, one watcher: surface, lang and verse never change while mounted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const close = useCallback((id: OfferId) => setPlaced((p) => p.filter((x) => x.offer !== id)), [])
  return <>{placed.map((p) => createPortal(<Offer key={p.offer} placed={p} surface={surface} lang={lang} data={data} copiedId={copiedId} onClose={close} />, p.el))}</>
}

function Offer({ placed, surface, lang, data, copiedId, onClose }: { placed: Placed; surface: Surface; lang: Locale; data: OfferData; copiedId: string | null; onClose: (id: OfferId) => void }) {
  const { offer, signal, taste, at, slot, engagedSec } = placed
  const ref = useRef<HTMLDivElement>(null)
  const taken = useRef(false)
  const event = { offer, signal, surface, taste, slot, at, engaged_sec: engagedSec }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        io.disconnect()
        offerSeen(offer)
        trackEvent(EVENTS.OfferViewed, event)
      },
      { threshold: 0.5 },
    )
    io.observe(el)
    return () => io.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onTap = (e: React.MouseEvent) => {
    const hit = e.target instanceof Element ? e.target.closest('a, button') : null
    // React sends clicks in a reels player (a portal) here too: only taps inside the card count.
    if (taken.current || !hit || !ref.current?.contains(hit) || hit.classList.contains('of-x')) return
    taken.current = true
    offerTaken(offer)
    trackEvent(EVENTS.OfferClicked, event)
  }

  const Card = CARDS[offer]
  const t = offersCopy(lang)
  return (
    <div ref={ref} className={`of of--${offer}`} lang={lang} onClickCapture={onTap}>
      <Card surface={surface} signal={signal} lang={lang} data={data} at={at} copiedId={copiedId} />
      <button
        type="button"
        className="of-x"
        aria-label={t.close}
        onClick={() => {
          if (!taken.current) offerClosed(offer)
          trackEvent(EVENTS.OfferClosed, event)
          onClose(offer)
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
  )
}
