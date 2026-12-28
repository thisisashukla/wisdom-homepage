'use client'

/**
 * Listen Ended: how much was really heard, sent when a listen stops. Listen Started and Listen Session
 * Completed say who began and who finished; this says where everyone else left.
 *
 *   const ended = useListenEnded(eng.state.playing, () => ({ session_id, scope, item_id, percent, ... }))
 *   ended.end('completed')
 *
 * Seconds count only while audio plays (screen locked included), so pauses never inflate them.
 * Sent as a beacon: on completion, when the page closes ('left'), and when
 * a paused page is put away ('paused_away', the last moment a phone browser can be relied on). Someone who
 * comes back and plays on sends another with the next `part`, so listened_sec adds up across parts.
 */

import { useCallback, useEffect, useRef } from 'react'
import { EVENTS, trackEventBeacon } from '@/lib/mixpanel'

export type ListenEndReason = 'completed' | 'left' | 'paused_away'

const MIN_SEC = 1

export function useListenEnded(playing: boolean, info: () => Record<string, unknown>) {
  const ms = useRef(0)
  const since = useRef<number | null>(null)
  const part = useRef(1)
  const read = useRef(info)
  read.current = info

  const settle = () => {
    if (since.current === null) return
    const now = Date.now()
    ms.current += now - since.current
    since.current = now
  }

  useEffect(() => {
    if (playing) {
      since.current = Date.now()
      return
    }
    settle()
    since.current = null
  }, [playing])

  const end = useCallback((reason: ListenEndReason) => {
    settle()
    const sec = Math.round(ms.current / 1000)
    if (sec < MIN_SEC) return
    trackEventBeacon(EVENTS.ListenEnded, { ...read.current(), ...(reason === 'completed' ? { percent: 100 } : {}), listened_sec: sec, end_reason: reason, part: part.current })
    ms.current = 0
    part.current += 1
  }, [])

  /** A new session on the same page starts its own count. */
  const restart = useCallback(() => {
    part.current = 1
  }, [])

  useEffect(() => {
    const onLeave = () => end('left')
    const onHide = () => {
      if (document.visibilityState === 'hidden' && since.current === null) end('paused_away')
    }
    window.addEventListener('pagehide', onLeave)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', onLeave)
      document.removeEventListener('visibilitychange', onHide)
      end('left')
    }
  }, [end])

  return { end, restart }
}
