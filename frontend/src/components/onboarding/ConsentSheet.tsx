'use client'

import React, { useEffect, useRef } from 'react'
import { haptic } from './motion'

/**
 * The explicit yes before what they write goes to our AI partners (wisdom/app/components/AIConsentSheet.tsx). Closing it
 * without answering is not an answer: they stay on the note screen and are asked again next time.
 */
export default function ConsentSheet({ onAnswer, onClose }: { onAnswer: (ok: boolean) => void; onClose: () => void }) {
  const allow = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    allow.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <div className="ob-sheet-veil" onClick={onClose}>
      <div className="ob-sheet" role="dialog" aria-modal="true" aria-labelledby="ob-consent" onClick={(e) => e.stopPropagation()}>
        <span className="ob-sheet-grip" aria-hidden="true" />
        <h2 className="ob-sheet-title" id="ob-consent">Let AI read your note?</h2>
        <p className="ob-sheet-body">Our AI providers read your answers and note to create a personalised plan. They never use it to train AI.</p>
        <button type="button" ref={allow} className="ob-cta" onClick={() => { haptic(12); onAnswer(true) }}>
          <span className="ob-cta-live" aria-hidden="true" />
          <span className="ob-cta-label">Allow</span>
        </button>
        <button type="button" className="ob-sheet-secondary" onClick={() => { haptic(); onAnswer(false) }}>Not now, skip my note</button>
        <a className="ob-sheet-policy" href="/privacy" target="_blank" rel="noopener">Privacy policy</a>
      </div>
    </div>
  )
}
