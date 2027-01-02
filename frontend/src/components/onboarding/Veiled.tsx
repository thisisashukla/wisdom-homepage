import React from 'react'

/**
 * A verse that isn't theirs yet: its first words read clearly, the rest sits under frosted glass, so they can tell there
 * is more but can't read it (wisdom/app/components/Veiled.tsx). `on` draws the glass.
 */
export default function Veiled({ text, lead = 3, on = true, className = '' }: { text: string; lead?: number; on?: boolean; className?: string }) {
  const words = text.split(/\s+/).filter(Boolean)
  const n = Math.max(0, Math.min(lead, words.length - 2)) // always keep at least two words hidden
  return (
    <p className={`ob-veiled${on ? ' is-on' : ''} ${className}`}>
      {n > 0 && <span>{words.slice(0, n).join(' ')} </span>}
      <span className="ob-veil" aria-hidden="true">{words.slice(n).join(' ')}</span>
    </p>
  )
}
