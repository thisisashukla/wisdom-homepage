'use client'

import React, { useEffect, useRef, useState } from 'react'
import Icon from './Icon'
import { Cta } from './parts'
import { haptic, reducedMotion } from './motion'
import type { LibraryPlan } from '@/lib/onboarding/libraryPicks'

/**
 * The reading plans, unwrapped (wisdom/app/screens/onboarding/Ob08b_LibraryScreen.tsx), in the app's two beats. Their week is
 * one moment and life brings more: a tally runs up while lines of Sanskrit drift behind a bundle of covers, tied
 * with a gold ribbon under a seal. They open it: the lock turns, the ribbon slips away and the covers slide apart into a shelf
 * that drifts through every plan, the ones nearest their feeling first, and three steps say how to come back to them.
 */
const TOTAL = 100_000
const TALLY_MS = 1600
const SEA = [
  'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन ।  मा कर्मफलहेतुर्भूर्मा ते सङ्गोऽस्त्वकर्मणि ॥',
  'चञ्चलं हि मनः कृष्ण प्रमाथि बलवद्दृढम् ।  तस्याहं निग्रहं मन्ये वायोरिव सुदुष्करम् ॥',
  'मात्रास्पर्शास्तु कौन्तेय शीतोष्णसुखदुःखदाः ।  आगमापायिनोऽनित्यास्तांस्तितिक्षस्व भारत ॥',
  'सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज ।  अहं त्वा सर्वपापेभ्यो मोक्षयिष्यामि मा शुचः ॥',
  'ध्यायतो विषयान्पुंसः सङ्गस्तेषूपजायते ।  सङ्गात्सञ्जायते कामः कामात्क्रोधोऽभिजायते ॥',
  'यदा यदा हि धर्मस्य ग्लानिर्भवति भारत ।  अभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम् ॥',
]

function Cover({ plan }: { plan?: LibraryPlan }) {
  const [broken, setBroken] = useState(false)
  return <span className="ob-cover">{plan?.image && !broken ? <img src={plan.image} alt="" width={96} height={128} onError={() => setBroken(true)} /> : <Icon name="library" weight="duotone" size={24} />}</span>
}

export default function LibraryScreen({ plans, onUnlock, onDone }: {
  plans: LibraryPlan[]
  onUnlock: (p: { via: 'bundle' | 'button'; sec: number; tallyDone: boolean }) => void
  onDone: () => void
}) {
  const [open, setOpen] = useState(false)
  const [shelf, setShelf] = useState(false)
  const [count, setCount] = useState(reducedMotion() ? TOTAL : 0)
  const shownAt = useRef(Date.now())
  const n = plans.length
  const at = (i: number) => plans[((i % n) + n) % n]

  useEffect(() => {
    if (reducedMotion()) return
    let raf = 0
    const t0 = performance.now() + 320
    const step = (t: number) => {
      const k = Math.max(0, Math.min(1, (t - t0) / TALLY_MS))
      setCount(Math.round(TOTAL * (1 - Math.pow(1 - k, 3))))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [])

  const unlock = (via: 'bundle' | 'button') => {
    if (open) return
    haptic(20)
    onUnlock({ via, sec: Math.round((Date.now() - shownAt.current) / 1000), tallyDone: count >= TOTAL })
    setOpen(true)
    setTimeout(() => setShelf(true), reducedMotion() ? 0 : 1000)
  }

  const steps = [
    { icon: 'map', label: 'Open Reading plans in the menu' },
    { icon: 'cards', label: `Pick from ${n} plans` },
    { icon: 'lotus', label: 'One verse and its lesson at a time' },
  ]
  return (
    <>
      <div className="ob-hero">
        <div className="ob-logo-slot" aria-hidden="true" />
        <h1 key={open ? 'open' : 'shut'} className="ob-title ob-rise ob-fit" style={{ '--d': open ? '900ms' : '0ms', '--len': 24 } as React.CSSProperties}>
          {open ? <><span>Reading plans</span><em>for life&apos;s moments</em></> : <><span>Your week is one moment.</span><em>Life brings more.</em></>}
        </h1>
        <p key={open ? 'sub-open' : 'sub-shut'} className="ob-sub ob-rise" style={{ '--d': open ? '1000ms' : '180ms' } as React.CSSProperties}>
          {open ? 'Seven verses for one life situation. A lesson from the scriptures, at your own pace.' : 'The scriptures hold a verse for each of them. Finding it yourself could take years.'}
        </p>
      </div>
      <div className={`ob-lib${open ? ' is-open' : ''}${shelf ? ' is-shelf' : ''}`}>
        <div className="ob-lib-box">
          <div className="ob-lib-sea" aria-hidden="true" lang="sa">{SEA.map((l, i) => <span key={i} style={{ '--i': i } as React.CSSProperties}>{l}   {l}</span>)}</div>
          {shelf && (
            <div className="ob-lib-shelf" role="img" aria-label={`${n} reading plans: ${plans.slice(0, 6).map((p) => p.title).join(', ')}`}>
              <div style={{ '--n': n } as React.CSSProperties}>
                {[...plans, ...plans, ...plans].map((p, i) => <span key={i}><Cover plan={p} /><small>{p.title}</small></span>)}
              </div>
            </div>
          )}
          <button type="button" className="ob-lib-bundle" onClick={() => unlock('bundle')} disabled={open} aria-label="A bundle of reading plans, tied with a ribbon. Tap to open it.">
            {[2, -2, -1, 1, 0].map((k) => <span key={k} className="ob-lib-tied" style={{ '--to': k, '--from': k === 0 ? 0 : Math.sign(k), zIndex: 5 - Math.abs(k) } as React.CSSProperties} data-k={Math.abs(k)}><Cover plan={at(k)} /></span>)}
            <i className="ob-lib-ribbon is-v" /><i className="ob-lib-ribbon is-h" />
            <span className="ob-lib-ring" />
            <span className="ob-lib-seal"><Icon name={open ? 'unlock' : 'lock'} weight="fill" size={20} /></span>
            <span className="ob-lib-finger"><Icon name="point" weight="duotone" size={28} /></span>
            <small>Tap to open</small>
          </button>
        </div>
        <div className="ob-lib-slot">
          {!open ? (
            <p className="ob-lib-tally ob-rise" style={{ '--d': '320ms' } as React.CSSProperties}><b>{count.toLocaleString('en-US')}{count >= TOTAL ? '+' : ''}</b><span>verses across the Gita, Ramayana, Mahabharata and Upanishads</span></p>
          ) : (
            <ol className="ob-lib-steps">{steps.map((s, i) => <li key={s.icon} className="ob-rise" style={{ '--d': `${1100 + i * 140}ms`, '--dy': '12px' } as React.CSSProperties}><span><Icon name={s.icon} weight="duotone" size={20} /><b>{i + 1}</b></span>{s.label}</li>)}</ol>
          )}
        </div>
      </div>
      <Cta delay={1700} onClick={() => (open ? onDone() : unlock('button'))}>{open ? 'Continue' : <><Icon name="unlock" weight="fill" size={16} /> See what&apos;s inside</>}</Cta>
    </>
  )
}
