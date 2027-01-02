'use client'

/**
 * The full-screen swipe player for Gita reels. Opened only through useReels (a shelf, a verse card, the hub cover or a
 * shared link). One reel per screen; the next starts by itself; after the last comes the end card. The browser's Back
 * button closes it. Only three <video> elements exist, moved from reel to reel, and the next one loads only once the
 * current one is playing. This file and the two feedback cards are the only places reels are tracked.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { chapterItemId, verseItemId, verseUrl } from '@/lib/gitaUrls'
import { EVENTS, trackEvent, trackEventBeacon, type EventName } from '@/lib/mixpanel'
import { QUESTION_AFTER, WATCHED_AT, reelFrame, reelUrl, reelVideo, reelsFor, reelsMemory, rememberReels } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'
import ReelsEndCard from './ReelsEndCard'
import ReelsQuestion from './ReelsQuestion'
import './reels.css'

type Via = 'open' | 'auto' | 'swipe' | 'button' | 'replay'
type LeftVia = 'auto' | 'swipe' | 'button' | 'close' | 'left_screen' | 'page'
type Stat = { i: number; position: number; part: number; watched: number; max: number; at: number }

export type ReelsPlayerProps = {
  chapter: number
  lang: Locale
  /** Reel to start on (index in the chapter's list). */
  index: number
  /** Which entry opened it: 'chapter_shelf' | 'chapter_start' | 'chapter_resume' | 'verse_card' | 'hub' | 'shared_link'. */
  location: string
  deepLink: boolean
  resumed: boolean
  pool: HTMLVideoElement[]
  onClose: () => void
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

export default function ReelsPlayer({ chapter, lang, index, location, deepLink, resumed, pool, onClose }: ReelsPlayerProps) {
  const t = reelsCopy(lang)
  const reels = reelsFor(chapter)
  const total = reels.length
  const [cur, setCur] = useState(index)
  const [muted, setMuted] = useState(deepLink) // a shared link opens without a tap, so without sound
  const [blocked, setBlocked] = useState(deepLink) // no sound allowed yet: show "Tap for sound"
  const [paused, setPaused] = useState(false)
  const [waiting, setWaiting] = useState(true)
  const [failed, setFailed] = useState(false)
  const [question, setQuestion] = useState<null | 'next' | 'play'>(null)

  const root = useRef<HTMLDivElement>(null)
  const feed = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const s = useRef({
    id: Math.random().toString(36).slice(2, 10), openedAt: Date.now(), cur: -1, via: 'open' as Via, closeVia: 'back', closed: false,
    muted: deepLink, held: false, asked: false, viewed: new Set<number>(), watched: new Set<number>(), watchedSec: 0, position: 0, done: false,
    stat: null as Stat | null,
  }).current

  // ── tracking ──────────────────────────────────────────────────────────────
  const base = (i: number) => ({
    item_type: i >= 0 && i < total ? 'reel' : 'reels',
    item_id: i >= 0 && i < total ? verseItemId(chapter, reels[i].v) : chapterItemId(chapter),
    chapter, reel: i >= 0 && i < total ? reels[i].v : null, reels_total: total, lang, location, reels_session: s.id,
  })
  const send = (event: EventName, props: Record<string, unknown> = {}, beacon = false) => (beacon ? trackEventBeacon : trackEvent)(event, { ...base(s.cur), ...props })
  const sendSession = (event: EventName, props: Record<string, unknown> = {}, beacon = false) =>
    (beacon ? trackEventBeacon : trackEvent)(event, { ...base(-1), reel: s.cur < total ? reels[s.cur]?.v ?? null : total, ...props })

  /** What was seen of the reel being left. Sent as a beacon; a reel left by switching apps can send a second part. */
  const endReel = (left_via: LeftVia, keep = false) => {
    const st = s.stat
    if (!st) return
    if (st.part === 1 || st.watched >= 1) {
      send(EVENTS.ReelEnded, { percent: Math.round(st.max * 100), watched_sec: Math.round(st.watched), completed: st.max >= WATCHED_AT, left_via, position: st.position, part: st.part }, true)
      st.part += 1
    }
    st.watched = 0
    if (!keep) s.stat = null
  }

  // ── video ─────────────────────────────────────────────────────────────────
  const videoAt = (i: number) => pool[i % pool.length]
  const attach = (i: number) => {
    if (i < 0 || i >= total) return
    const v = videoAt(i)
    const src = reelVideo(chapter, reels[i].v, lang)
    const box = feed.current?.children[i]?.querySelector('.rp-media')
    if (v.src !== src) v.src = src
    v.preload = 'auto'
    if (box && v.parentElement !== box) box.appendChild(v)
  }
  const play = (i: number) => {
    const v = videoAt(i)
    v.muted = s.muted
    v.play().then(
      () => setPaused(false),
      (e: DOMException) => {
        if (s.cur !== i || e?.name === 'AbortError') return
        if (e?.name === 'NotAllowedError' && !v.muted) {
          s.muted = true
          setMuted(true)
          setBlocked(true)
          v.muted = true
          v.play().catch(() => setPaused(true))
        } else setPaused(true)
      },
    )
  }
  const questionDue = () => !s.asked && !reelsMemory(chapter).more && (reelsMemory(chapter).seen?.length ?? 0) >= QUESTION_AFTER

  const show = (i: number) => {
    if (i === s.cur) return
    const via = s.via
    if (s.stat) endReel(via === 'auto' ? 'auto' : via === 'button' || via === 'replay' ? 'button' : 'swipe')
    pool.forEach((v, k) => {
      if (i >= total || k !== i % pool.length) v.pause()
    })
    s.cur = i
    s.via = 'swipe'
    setCur(i)
    setFailed(false)
    setPaused(false)
    if (i >= total) {
      if (!s.done) sendSession(EVENTS.ReelsCompleted, { reels_viewed: s.viewed.size, reels_watched: s.watched.size })
      s.done = true
      return
    }
    attach(i)
    attach(i - 1) // kept for swiping back; its file is already here
    const v = videoAt(i)
    if (via !== 'open') v.currentTime = 0
    setWaiting(v.readyState < 3)
    s.position += 1
    s.viewed.add(i)
    s.stat = { i, position: s.position, part: 1, watched: 0, max: 0, at: 0 }
    send(EVENTS.ReelViewed, { position: s.position, via, sound_on: !s.muted })
    rememberReels(chapter, { last: reels[i].v })
    if (questionDue()) ask('play')
    else play(i)
  }

  const go = (i: number, via: Via) => {
    const f = feed.current
    if (!f || i < 0 || i > total) return
    s.via = via
    f.scrollTo({ top: i * f.clientHeight, behavior: Math.abs(i - s.cur) > 1 || reducedMotion() ? 'auto' : 'smooth' })
  }

  const ask = (then: 'next' | 'play') => {
    s.asked = true
    videoAt(s.cur).pause()
    setQuestion(then)
    sendSession(EVENTS.ReelsQuestionViewed, { asked_in: 'popup', reels_watched: s.watched.size })
  }
  const answer = (a: 'yes' | 'no' | 'closed') => {
    rememberReels(chapter, { more: a })
    sendSession(EVENTS.ReelsQuestionAnswered, { answer: a, asked_in: 'popup', reels_watched: s.watched.size })
  }
  const afterQuestion = () => {
    const then = question
    setQuestion(null)
    if (then === 'next') go(s.cur + 1, 'auto')
    else play(s.cur)
  }

  const toggle = () => {
    if (s.cur >= total || question) return
    const v = videoAt(s.cur)
    if (blocked) return setSound(true)
    if (v.paused) {
      play(s.cur)
      send(EVENTS.ReelControlClicked, { control: 'play' })
    } else {
      v.pause()
      setPaused(true)
      send(EVENTS.ReelControlClicked, { control: 'pause' })
    }
  }
  const setSound = (on: boolean) => {
    s.muted = !on
    setMuted(!on)
    setBlocked(false)
    send(EVENTS.ReelControlClicked, { control: on ? 'sound_on' : 'sound_off' })
    if (s.cur >= total) return
    const v = videoAt(s.cur)
    v.muted = !on
    if (on && v.currentTime < 6) v.currentTime = 0 // the first lines are the hook: hear them
    if (on) play(s.cur)
  }

  const close = useCallback((via: 'button' | 'escape') => {
    s.closeVia = via
    if (window.history.state?.wqReels) window.history.back()
    else shut()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const report = (via: string) => {
    if (s.closed) return
    s.closed = true
    endReel(via === 'page' || via === 'link' ? 'page' : 'close')
    sendSession(EVENTS.ReelsClosed, {
      via, reels_viewed: s.viewed.size, reels_watched: s.watched.size, watched_sec: Math.round(s.watchedSec), open_sec: Math.round((Date.now() - s.openedAt) / 1000), sound_on: !s.muted,
    }, true)
  }
  const shut = () => {
    report(s.closeVia)
    onClose()
  }

  // Handlers below run long after the first render, so they read the latest functions from here.
  const fn = useRef({ show, go, toggle, endReel, report, shut, questionDue, ask, play })
  fn.current = { show, go, toggle, endReel, report, shut, questionDue, ask, play }

  useEffect(() => {
    const f = feed.current!
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    window.history.pushState({ ...window.history.state, wqReels: chapter }, '')
    sendSession(EVENTS.ReelsOpened, { reel: reels[index].v, resumed, deep_link: deepLink, reels_watched_before: reelsMemory(chapter).seen?.length ?? 0 })

    const offs = pool.map((v) => {
      const mine = () => s.cur < total && v === videoAt(s.cur)
      const on = {
        timeupdate: () => {
          const st = s.stat
          if (!mine() || !st || !v.duration) return
          const d = v.currentTime - st.at
          if (d > 0 && d < 1.5) {
            st.watched += d
            s.watchedSec += d
          }
          st.at = v.currentTime
          st.max = Math.max(st.max, v.currentTime / v.duration)
          if (bar.current) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`
          if (st.max >= WATCHED_AT && !s.watched.has(st.i)) {
            s.watched.add(st.i)
            const seen = new Set(reelsMemory(chapter).seen ?? [])
            rememberReels(chapter, { seen: Array.from(seen.add(reels[st.i].v)) })
          }
          // The next reel loads once this one is well under way, so leaving early costs no extra data.
          if (v.currentTime > 2.5) attach(s.cur + 1)
        },
        playing: () => mine() && setWaiting(false),
        waiting: () => mine() && setWaiting(true),
        ended: () => {
          if (!mine()) return
          if (s.stat) s.stat.max = 1
          if (fn.current.questionDue()) fn.current.ask('next')
          else fn.current.go(s.cur + 1, 'auto')
        },
        error: () => {
          if (!mine() || !v.src) return
          setFailed(true)
          send(EVENTS.ReelFailed, { reason: v.error?.message || `code_${v.error?.code ?? 0}` })
        },
      }
      Object.entries(on).forEach(([k, h]) => v.addEventListener(k, h))
      return () => Object.entries(on).forEach(([k, h]) => v.removeEventListener(k, h))
    })

    f.scrollTo({ top: index * f.clientHeight, behavior: 'auto' })
    fn.current.show(index)
    const seen = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && e.intersectionRatio > 0.6 && fn.current.show(Number((e.target as HTMLElement).dataset.i))),
      { root: f, threshold: [0.61] },
    )
    Array.from(f.children).forEach((c) => seen.observe(c))

    const onPop = () => fn.current.shut()
    const onPageHide = () => fn.current.report(s.closeVia === 'link' ? 'link' : 'page')
    const onVisible = () => {
      if (s.cur >= total) return
      const v = videoAt(s.cur)
      if (document.visibilityState === 'hidden') {
        s.held = !v.paused
        v.pause()
        fn.current.endReel('left_screen', true)
      } else if (s.held) fn.current.play(s.cur)
    }
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(TEXTAREA|INPUT)$/.test((e.target as HTMLElement).tagName)
      if (e.key === 'Escape') {
        e.preventDefault()
        close('escape')
      } else if (e.key === 'Tab') trapTab(e, root.current)
      else if (typing) return
      else if (e.key === 'ArrowDown') {
        e.preventDefault()
        fn.current.go(s.cur + 1, 'button')
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        fn.current.go(s.cur - 1, 'button')
      } else if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON' && (e.target as HTMLElement).tagName !== 'A') {
        e.preventDefault()
        fn.current.toggle()
      }
    }
    const onResize = () => f.scrollTo({ top: s.cur * f.clientHeight, behavior: 'auto' })
    window.addEventListener('popstate', onPop)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', onVisible)
    root.current?.focus({ preventScroll: true })
    return () => {
      seen.disconnect()
      offs.forEach((off) => off())
      pool.forEach((v) => {
        v.pause()
        v.removeAttribute('src')
        v.load()
        v.remove()
      })
      document.documentElement.style.overflow = overflow
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisible)
      opener?.focus?.({ preventScroll: true })
    }
    // Mounted once per opening (useReels keys it).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const reel = cur < total ? reels[cur] : null
  const share = reel
    ? `https://wa.me/?text=${encodeURIComponent(`${t.shareText(chapter, reel.v, reel[lang].hook)}\nhttps://wisdomquotes.in${reelUrl(chapter, reel.v, lang)}&utm_source=whatsapp&utm_medium=reel`)}`
    : ''

  return createPortal(
    <div ref={root} className={`rp ${paused && !question ? 'is-paused' : ''} ${waiting && !paused && !failed && reel ? 'is-waiting' : ''}`} role="dialog" aria-modal="true" aria-label={t.player(chapter)} lang={lang} tabIndex={-1}>
      <div className="rp-feed" ref={feed} onClick={(e) => (e.target as HTMLElement).closest('.rp-slide') && !(e.target as HTMLElement).closest('.rp-end') && toggle()}>
        {reels.map((r, i) => (
          <div key={r.v} className="rp-slide" data-i={i} aria-hidden={i !== cur}>
            <div className="rp-media" style={Math.abs(i - cur) < 2 ? { backgroundImage: `url(${reelFrame(chapter, r.v, lang)})` } : undefined} />
          </div>
        ))}
        <div className="rp-slide" data-i={total} aria-hidden={cur !== total}>
          {cur >= total - 1 && (
            <ReelsEndCard
              chapter={chapter}
              lang={lang}
              active={cur === total}
              send={(event, props) => sendSession(event, { ...props, reels_watched: s.watched.size })}
              onAgain={() => go(0, 'replay')}
              onLink={() => (s.closeVia = 'link')}
            />
          )}
        </div>
      </div>

      <button type="button" className="rp-icon rp-close" onClick={() => close('button')} aria-label={t.close}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>

      {reel && (
        <>
          <button type="button" className="rp-icon rp-sound" onClick={() => setSound(muted)} aria-label={muted ? t.soundOn : t.soundOff}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path className="rp-fill" d="M4 9v6h4l5 4V5L8 9z" />
              <path d={muted ? 'M17 9l5 6M22 9l-5 6' : 'M17 8.5a5 5 0 010 7M19.5 6a9 9 0 010 12'} />
            </svg>
          </button>
          <button type="button" className="rp-play" onClick={toggle} aria-label={t.playPause} tabIndex={paused ? 0 : -1}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
          </button>
          {blocked && !question && (
            <button type="button" className="rp-tap" onClick={() => setSound(true)}>{t.tapSound}</button>
          )}
          {failed && (
            <div className="rp-failed" role="alert">
              <p>{t.failed}</p>
              <button
                type="button"
                className="sx-btn sx-btn--primary sx-btn--sm"
                onClick={() => {
                  setFailed(false)
                  setWaiting(true)
                  videoAt(cur).load()
                  play(cur)
                }}
              >
                {t.retry}
              </button>
            </div>
          )}
          <div className="rp-acts">
            <a href={verseUrl(chapter, reel.v, lang)} data-mp-location="reels_read_verse" aria-label={t.readLabel(chapter, reel.v)} onClick={() => (s.closeVia = 'link')}>{t.read}</a>
            <a href={share} target="_blank" rel="noopener noreferrer" data-mp-tracked aria-label={t.shareLabel} onClick={() => send(EVENTS.ReelShared, { method: 'whatsapp' })}>{t.share}</a>
          </div>
          <div className="rp-steps">
            <button type="button" className="rp-icon" onClick={() => go(cur - 1, 'button')} disabled={cur === 0} aria-label={t.prev}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7" /></svg></button>
            <button type="button" className="rp-icon" onClick={() => go(cur + 1, 'button')} aria-label={t.next}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg></button>
          </div>
          <div className="rp-bar" aria-hidden="true"><span ref={bar} /></div>
        </>
      )}

      {question && <ReelsQuestion lang={lang} onAnswer={answer} onDone={afterQuestion} />}
    </div>,
    document.body,
  )
}

function trapTab(e: KeyboardEvent, box: HTMLElement | null) {
  if (!box) return
  const all = Array.from(box.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), textarea, input')).filter((x) => x.tabIndex >= 0 && x.offsetParent !== null && !x.closest('[aria-hidden="true"]'))
  if (!all.length) return
  const first = all[0]
  const last = all[all.length - 1]
  const at = document.activeElement
  if (e.shiftKey && (at === first || at === box)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && at === last) {
    e.preventDefault()
    first.focus()
  }
}
