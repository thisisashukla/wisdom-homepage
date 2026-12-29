'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EVENTS, trackEvent, trackEventBeacon } from '@/lib/mixpanel'
import type { EventName } from '@/lib/analytics/events'
import './site.css'

/** Messages a game in public/game-files/<slug> posts to this page ({ source: 'wisdom-game', type, ...props }). */
const GAME_EVENTS: Record<string, EventName> = {
  loaded: EVENTS.GameLoaded,
  failed: EVENTS.GameFailed,
  help: EVENTS.GameHelpOpened,
  started: EVENTS.GameStarted,
  wave: EVENTS.GameWaveCompleted,
  astra: EVENTS.AstraSelected,
  paused: EVENTS.GamePaused,
  completed: EVENTS.GameCompleted,
}

/** What the game says about itself right now; nothing until its first script has run. */
type GameWindow = Window & { wisdomGame?: { status: () => Record<string, unknown> } }

export type GameLauncherProps = {
  /** Folder in public/games; also the item_id on every event. */
  slug: string
  label: string
  /** Accessible name of the game's frame. */
  title: string
  closeLabel?: string
  location?: string
}

/**
 * The button that opens a Wisdom game over the whole screen. Nothing of the game loads until the tap.
 * The browser's Back button closes the game and leaves the reader on the page. This is the only place
 * games are tracked.
 */
export default function GameLauncher({ slug, label, title, closeLabel = 'Close', location = 'hero' }: GameLauncherProps) {
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const frame = useRef<HTMLIFrameElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const session = useRef({ id: '', at: 0, via: 'back' })

  const start = () => {
    session.current = { id: Math.random().toString(36).slice(2, 10), at: Date.now(), via: 'back' }
    trackEvent(EVENTS.GameOpened, { item_id: slug, item_type: 'game', game_session: session.current.id, location })
    window.history.pushState({ ...window.history.state, wqGame: slug }, '')
    setReady(false)
    setOpen(true)
  }
  const close = useCallback(() => {
    session.current.via = 'button'
    if (window.history.state?.wqGame) window.history.back()
    else setOpen(false)
  }, [])

  useEffect(() => {
    if (!open) return
    const opener = button.current
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const game = () => ({ item_id: slug, item_type: 'game', game_session: session.current.id })
    const status = () => {
      try {
        return (frame.current?.contentWindow as GameWindow | null)?.wisdomGame?.status() ?? { stage: 'loading' }
      } catch {
        return { stage: 'loading' }
      }
    }
    // Once per opening, read while the game is still on the page, sent so it survives the page going away.
    let closed = false
    const onClosed = (via: string) => {
      if (closed) return
      closed = true
      trackEventBeacon(EVENTS.GameClosed, { ...game(), ...status(), via, open_sec: Math.round((Date.now() - session.current.at) / 1000) })
    }
    const onPop = () => {
      onClosed(session.current.via)
      setOpen(false)
    }
    const onPageHide = () => onClosed('page')
    // On a phone most visits end by switching apps, and nothing fires after this.
    const onHidden = () => {
      if (document.visibilityState === 'hidden' && !closed) trackEventBeacon(EVENTS.GamePaused, { ...game(), ...status(), via: 'left_screen' })
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow || e.data?.source !== 'wisdom-game') return
      const { type, source: _source, ...props } = e.data as { type: string; source: string } & Record<string, unknown>
      void _source
      if (type === 'close') return close()
      if (type === 'loaded') {
        setReady(true)
        frame.current?.contentWindow?.focus()
      }
      const name = GAME_EVENTS[type]
      if (name) trackEvent(name, { ...game(), ...props })
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('message', onMessage)
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onHidden)
    return () => {
      document.documentElement.style.overflow = prev
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('message', onMessage)
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onHidden)
      opener?.focus({ preventScroll: true })
    }
  }, [open, slug, close])

  return (
    <>
      <button ref={button} type="button" className="sx-btn sx-btn--primary" onClick={start}>
        {label}
      </button>
      {open &&
        createPortal(
          <div className="sx-game" role="dialog" aria-modal="true" aria-label={title}>
            <iframe ref={frame} src={`/game-files/${slug}/index.html`} title={title} allow="autoplay; fullscreen" />
            {!ready && (
              <button type="button" className="sx-btn sx-btn--link sx-game-close" onClick={close}>
                {closeLabel}
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
