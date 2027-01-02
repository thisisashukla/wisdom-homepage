'use client'

/** The one-tap question that comes up once, after a few reels: "see these for other chapters?" Yes / No. */
import { useEffect, useRef, useState } from 'react'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'

export default function ReelsQuestion({ lang, onAnswer, onDone }: { lang: Locale; onAnswer: (a: 'yes' | 'no' | 'closed') => void; onDone: () => void }) {
  const t = reelsCopy(lang)
  const [sent, setSent] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  const pick = (a: 'yes' | 'no') => {
    if (sent) return
    onAnswer(a)
    setSent(true)
    setTimeout(onDone, 1300)
  }
  return (
    <div className="rp-q" ref={box} role="group" aria-label={t.q} tabIndex={-1}>
      <div className="rp-q-card">
        {sent ? (
          <p className="rp-q-text" role="status">{t.qThanks}</p>
        ) : (
          <>
            <button type="button" className="rp-icon rp-q-close" aria-label={t.qClose} onClick={() => { onAnswer('closed'); onDone() }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
            <p className="rp-q-text">{t.q}</p>
            <div className="rp-q-btns">
              <button type="button" className="sx-btn sx-btn--primary" onClick={() => pick('yes')}>{t.yes}</button>
              <button type="button" className="rp-ghost" onClick={() => pick('no')}>{t.no}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
