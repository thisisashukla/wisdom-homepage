'use client'

/** Line Opened once per verse when its word meanings are opened (details[data-rk-verse]). */
import { useEffect } from 'react'
import { EVENTS, trackEvent } from '@/lib/mixpanel'

export default function WordsTracker() {
  useEffect(() => {
    const seen = new Set<string>()
    const onToggle = (e: Event) => {
      const el = e.target
      if (!(el instanceof HTMLDetailsElement) || !el.open) return
      const id = el.dataset.rkVerse
      if (!id || seen.has(id)) return
      seen.add(id)
      trackEvent(EVENTS.LineOpened, { item_id: id, item_type: 'verse', location: 'word_meanings' })
    }
    document.addEventListener('toggle', onToggle, true)
    return () => document.removeEventListener('toggle', onToggle, true)
  }, [])
  return null
}
