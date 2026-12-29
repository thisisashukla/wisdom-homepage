'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EVENTS, trackEvent } from '@/lib/mixpanel'
import type { EventName } from '@/lib/analytics/events'
import './site.css'

/** Messages a game in public/game-files/<slug> posts to this page ({ source: 'wisdom-game', type, ...props }). */
const GAME_EVENTS: Record<string, EventName> = {
  loaded: EVENTS.GameLoaded,
  started: EVENTS.GameStarted,
  wave: EVENTS.GameWaveCompleted,
  completed: EVENTS.GameCompleted,
}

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

  const start = () => {
    trackEvent(EVENTS.GameOpened, { item_id: slug, item_type: 'game', location })
    window.history.pushState({ ...window.history.state, wqGame: slug }, '')
    setReady(false)
    setOpen(true)
  }
  const close = useCallback(() => {
    if (window.history.state?.wqGame) window.history.back()
    else setOpen(false)
  }, [])

  useEffect(() => {
    if (!open) return
    const opener = button.current
    const prev = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    const onPop = () => setOpen(false)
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
      if (name) trackEvent(name, { item_id: slug, item_type: 'game', ...props })
    }
    window.addEventListener('popstate', onPop)
    window.addEventListener('message', onMessage)
    return () => {
      document.documentElement.style.overflow = prev
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('message', onMessage)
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
