'use client'

import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import Icon from './Icon'
import { haptic } from './motion'
import { EVENTS, trackEvent } from '@/lib/mixpanel'
import { indexAt, timeNarration, type BlockKind } from '@/lib/onboarding/listenScript'
import type { Narration } from '@/lib/onboarding/types'

/**
 * A day, spoken for them (wisdom/app/components/onboarding/RevealListen.tsx). A plum disc with a ring that fills as it
 * plays, a waveform either side, and the line being said under it. Nothing plays by itself. The narration is written on
 * first ask and takes some seconds, so it is asked for ahead (`prefetch`); a tap before it is ready waits and then plays.
 */
type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'done' | 'error' | 'ready'
export type ListenHandle = { play: () => void }

// Played inside the tap, so a browser that only allows sound from a tap still allows it once the narration has come.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
const RING = 2 * Math.PI * 32
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`

const Listen = forwardRef<ListenHandle, {
  load: () => Promise<Narration>
  prefetch?: boolean
  /** Until the first play: rings leave the disc, and the line says what they will hear. */
  invite?: boolean
  dark?: boolean
  track: { page: string; item_id?: string; day: number; source: string }
  onStart?: () => void
  /** Which part is being said, so the page can follow the voice; null when it isn't playing. */
  onPart?: (kind: BlockKind | null) => void
  onDone?: () => void
  onError?: () => void
}>(function Listen({ load, prefetch = false, invite = false, dark = false, track, onStart, onPart, onDone, onError }, ref) {
  const [status, setStatus] = useState<Status>('idle')
  const [n, setN] = useState<Narration | null>(null)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const audio = useRef<HTMLAudioElement | null>(null)
  const request = useRef<Promise<Narration> | null>(null)
  const begun = useRef(false)
  const heard = useRef({ sec: 0, last: 0, top: 0 })
  const live = useRef(true)
  const cb = useRef({ onStart, onPart, onDone, onError })
  cb.current = { onStart, onPart, onDone, onError }
  const trackRef = useRef(track)
  trackRef.current = track

  const ask = useCallback(() => {
    if (!request.current) {
      request.current = load()
      request.current.then((x) => { if (live.current) { setN(x); setLength(x.duration) } }, () => { request.current = null })
    }
    return request.current
  }, [load])
  useEffect(() => { if (prefetch) ask().catch(() => {}) }, [prefetch, ask])

  const timed = useMemo(() => (n ? timeNarration(n.segments, length || n.duration) : null), [n, length])
  const at = timed ? indexAt(timed.lines, time + 0.15) : -1
  const line = at >= 0 && timed ? timed.lines[at] : null
  const on = status === 'playing'
  const part = on ? line?.kind ?? null : null
  useEffect(() => { cb.current.onPart?.(part) }, [part])

  // The clock, a few times a second, and how much was really heard.
  useEffect(() => {
    if (!on) return
    heard.current.last = Date.now()
    const t = setInterval(() => {
      const now = Date.now()
      heard.current.sec += (now - heard.current.last) / 1000
      heard.current.last = now
      const x = audio.current?.currentTime ?? 0
      heard.current.top = Math.max(heard.current.top, x)
      setTime(x)
    }, 120)
    return () => clearInterval(t)
  }, [on])

  const ended = useRef(false)
  const report = useCallback((reason: 'completed' | 'left') => {
    if (!begun.current || ended.current) return
    ended.current = true
    const total = audio.current && Number.isFinite(audio.current.duration) ? audio.current.duration : 0
    trackEvent(EVENTS.ListenEnded, {
      ...trackRef.current, scope: 'plan_day', end_reason: reason, listened_sec: Math.round(heard.current.sec),
      percent: reason === 'completed' ? 100 : total ? Math.round((heard.current.top / total) * 100) : 0,
    })
  }, [])
  useEffect(() => {
    live.current = true
    return () => { live.current = false; report('left'); audio.current?.pause(); audio.current = null }
  }, [report])

  const start = async () => {
    let el = audio.current
    if (!el) {
      el = new Audio()
      el.preload = 'auto'
      audio.current = el
      el.addEventListener('pause', () => setStatus((s) => (s === 'playing' ? 'paused' : s)))
      el.addEventListener('loadedmetadata', () => { const d = audio.current?.duration ?? 0; if (Number.isFinite(d) && d > 1) setLength(d) })
      el.addEventListener('ended', () => {
        if (!begun.current) return
        report('completed')
        setStatus('done')
        cb.current.onDone?.()
      })
    }
    let got = n
    if (!got) {
      setStatus('loading')
      el.src = SILENCE
      el.play().catch(() => {})
      try { got = await ask() } catch {
        if (live.current) { setStatus('error'); cb.current.onError?.() }
        return
      }
      if (!live.current) return
    }
    if (el.src !== got.url) el.src = got.url
    try {
      if (status === 'done') el.currentTime = 0
      await el.play()
      if (!live.current) { el.pause(); return }
      setStatus('playing')
      if (!begun.current) {
        begun.current = true
        trackEvent(EVENTS.ListenStarted, { ...trackRef.current, scope: 'plan_day', duration_sec: Math.round(got.duration) })
        cb.current.onStart?.()
      }
    } catch (e) {
      if (!live.current) return
      // The browser wants a fresh tap now that there is something to play, or the file would not load.
      if ((e as Error)?.name === 'NotAllowedError') setStatus('ready')
      else { setStatus('error'); cb.current.onError?.() }
    }
  }
  const toggle = () => {
    haptic()
    if (status === 'loading') return
    if (on) { audio.current?.pause(); return }
    void start()
  }
  useImperativeHandle(ref, () => ({ play: () => { if (!on && status !== 'loading') void start() } }))

  const inviting = invite && (status === 'idle' || status === 'ready')
  const total = length || n?.duration || 0
  const say = status === 'loading' ? 'Getting it ready'
    : status === 'paused' ? 'Paused'
    : status === 'error' ? "Couldn't play it. Tap to try again"
    : status === 'done' ? 'Tap to hear it again'
    : on ? null
    : `What this ${dark ? 'story' : 'verse'} means for you${total ? `  ·  ${clock(total)}` : ''}`
  return (
    <div className={`ob-listen${on ? ' is-on' : ''}${status === 'loading' ? ' is-busy' : ''}${inviting ? ' is-inviting' : ''}`}>
      <div className="ob-listen-stage">
        <span className="ob-listen-wave" aria-hidden="true">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ '--i': i, '--h': 0.3 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6)) } as React.CSSProperties} />)}</span>
        <button type="button" className="ob-listen-disc" onClick={toggle} aria-label={on ? 'Pause' : status === 'loading' ? 'Getting the audio ready' : 'Listen'} aria-busy={status === 'loading'}>
          <svg viewBox="0 0 68 68" aria-hidden="true">
            <circle cx="34" cy="34" r="32" className="is-track" />
            <circle cx="34" cy="34" r="32" className="is-fill" strokeDasharray={RING} strokeDashoffset={status === 'loading' ? RING * 0.78 : RING * (1 - (total ? Math.min(1, time / total) : 0))} />
          </svg>
          <span><Icon name={on ? 'pause' : 'play'} weight="fill" size={22} /></span>
        </button>
      </div>
      {say !== null ? (
        <button type="button" className="ob-listen-say" onClick={toggle} tabIndex={-1}>{say}</button>
      ) : (
        <p key={line?.start ?? 'none'} className={`ob-listen-line${line?.kind === 'sanskrit' ? ' is-deva' : ''}`} lang={line?.kind === 'sanskrit' ? 'sa' : undefined}>{line?.text ?? ''}</p>
      )}
    </div>
  )
})
export default Listen
