'use client'

import React from 'react'
import Icon from './Icon'
import { haptic } from './motion'
import { situationArt, situationLine, situationShort, type Chip } from '@/lib/onboarding/situations'

/**
 * The note screen's situations, two by two (wisdom/app/components/onboarding/SituationList.tsx): a painted medallion over
 * a short label; the full thought appears under the grid once one is chosen. While they load the four tiles are already in
 * place, breathing, and fill in where they stand. The choice is marked in the feeling's colour.
 */
export default function SituationTiles({ chips, picked, loading, tone, onPick }: { chips: Chip[]; picked?: string; loading: boolean; tone: 'heavy' | 'light'; onPick: (id: string | undefined) => void }) {
  const chosen = chips.find((c) => c.id === picked)
  const slots: (Chip | null)[] = loading ? [null, null, null, null] : chips
  return (
    <div className={`tone-${tone}`}>
      <div className="ob-tiles" role="radiogroup" aria-label="Which of these sounds like you" aria-busy={loading}>
        {slots.map((c, i) => {
          const on = !!c && c.id === picked
          return (
            <div key={i} className="ob-card-in" style={{ '--d': `${320 + i * 140}ms` } as React.CSSProperties}>
              <button
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={c ? c.label : 'Loading'}
                disabled={!c}
                className={`ob-tile${on ? ' is-on' : ''}${c ? '' : ' is-ghost'}`}
                onClick={() => { if (!c) return; haptic(); onPick(on ? undefined : c.id) }}
              >
                <span className="ob-tile-medal">
                  {c && <img src={situationArt(c.id)} alt="" width={84} height={84} />}
                  <span className="ob-badge"><Icon name="check" weight="bold" size={12} /></span>
                </span>
                <span className="ob-tile-label">{c ? situationShort(c.id, c.label) : <i />}</span>
              </button>
            </div>
          )
        })}
      </div>
      <p key={chosen?.id ?? 'none'} className={`ob-thought ob-rise${chosen ? ' is-chosen' : ''}`} aria-live="polite">
        {chosen ? `“${situationLine(chosen.id, chosen.label)}”` : 'Tap the one closest to you.'}
      </p>
    </div>
  )
}
