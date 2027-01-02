'use client'

/**
 * Opens the reels player over the page: const { open, player } = useReels(1, 'en').
 *
 * Phones let a video start with sound only if it was started (or load() was called on it) inside the tap itself.
 * So the tap creates the player's three <video> elements here, before the player's code has even arrived, and the
 * player reuses them for every reel. Opened by a link there is no tap: it starts muted with "Tap for sound".
 */
import { useCallback, useState } from 'react'
import dynamic from 'next/dynamic'
import { reelVideo, reelsFor } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import '@/components/site/site.css'

const load = () => import('./ReelsPlayer')
const ReelsPlayer = dynamic(load, { ssr: false })

export const POOL = 3

export function makePool(chapter: number, index: number, lang: Locale): HTMLVideoElement[] {
  const pool = Array.from({ length: POOL }, () => {
    const v = document.createElement('video')
    v.playsInline = true
    v.setAttribute('playsinline', '')
    v.preload = 'none'
    v.load()
    return v
  })
  const reel = reelsFor(chapter)[index]
  const first = pool[index % POOL]
  first.src = reelVideo(chapter, reel.v, lang)
  first.preload = 'auto'
  first.play().catch(() => {})
  return pool
}

type Session = { index: number; location: string; deepLink: boolean; resumed: boolean; pool: HTMLVideoElement[] }

export function useReels(chapter: number, lang: Locale) {
  const [session, setSession] = useState<Session | null>(null)
  const open = useCallback(
    (verse: number, location: string, opts: { deepLink?: boolean; resumed?: boolean } = {}) => {
      const index = Math.max(0, reelsFor(chapter).findIndex((r) => r.v === verse))
      setSession({ index, location, deepLink: !!opts.deepLink, resumed: !!opts.resumed, pool: makePool(chapter, index, lang) })
    },
    [chapter, lang],
  )
  const player = session ? <ReelsPlayer key={session.location + session.index} chapter={chapter} lang={lang} {...session} onClose={() => setSession(null)} /> : null
  return { open, player, warm: load }
}
