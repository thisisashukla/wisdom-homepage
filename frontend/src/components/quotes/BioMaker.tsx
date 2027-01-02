'use client'

/**
 * Bio maker for the Instagram bio pages. Pick a mood, a symbol, the meaning and source, add a line
 * about yourself, and copy a bio that fits Instagram's 150 characters. Lines come from props
 * (getBioLines on the server), so nothing is fetched. The first mood's first line renders on the
 * server, so the preview reads fine before JS. The first copy of the session opens NextStepSheet.
 */

import { useEffect, useId, useMemo, useState } from 'react'
import { EVENTS, trackEvent } from '@/lib/mixpanel'
import type { BioLine, BioMood, Locale } from '@/lib/quotes-shared'
import { claimFirstAction, showToast, writeClipboard, type SheetAction } from './session'
import NextStepSheet, { loadNextStepSheet } from './SafeNextStepSheet'
import './bio.css'

/** Instagram's bio limit. Counted in UTF-16 units, so an emoji counts as 2, the safe side. */
export const BIO_LIMIT = 150
const ACCENTS = ['', '🪷', '🕉️', '✨', '🔱', '🙏', '🌙']
/** A line and its source within this many characters still leave room for a name or city. */
const ROOMY = 90
const fullLength = (l: BioLine): number => l.sa.length + l.src.length + 2

type Script = 'deva' | 'iast'
type Options = { script: Script; meaning: boolean; source: boolean; accent: string; about: string }

export type BioMakerProps = {
  heading: string
  sub: string
  moods: BioMood[]
  lines: BioLine[]
  locale: Locale
  pageKey?: string
  /** Opens on this line (a quote id), when the maker has it. */
  startId?: string | null
}

const T = {
  en: {
    mood: 'How do you want to come across?',
    accent: 'A symbol',
    none: 'None',
    about: 'A line about you',
    aboutHint: 'Optional. Your name, work or city.',
    placeholder: 'Ananya · Pune · Architect',
    meaning: 'Meaning',
    source: 'Source',
    deva: 'देवनागरी',
    iast: 'Roman',
    copy: 'Copy bio',
    another: 'Another line',
    copied: 'Bio copied',
    failed: 'Could not copy. Select the text and copy it.',
    tip: 'Now open Instagram, tap Edit profile and paste it into Bio.',
    count: (n: number) => `${n} of ${BIO_LIMIT}`,
    over: 'A little long for Instagram.',
    fit: 'Make it fit',
    read: 'Read the full verse',
    handle: 'your_name',
    preview: 'How your bio will look',
    options: 'Bio options',
  },
  hi: {
    mood: 'आप कैसे दिखना चाहते हैं?',
    accent: 'एक चिह्न',
    none: 'कोई नहीं',
    about: 'अपने बारे में एक पंक्ति',
    aboutHint: 'चाहें तो। नाम, काम या शहर।',
    placeholder: 'अनन्या · पुणे · आर्किटेक्ट',
    meaning: 'अर्थ',
    source: 'स्रोत',
    deva: 'देवनागरी',
    iast: 'Roman',
    copy: 'बायो कॉपी करें',
    another: 'दूसरा श्लोक',
    copied: 'बायो कॉपी हो गया',
    failed: 'कॉपी नहीं हुआ। टेक्स्ट चुनकर कॉपी करें।',
    tip: 'अब Instagram खोलें, Edit profile पर जाएं और Bio में पेस्ट करें।',
    count: (n: number) => `${BIO_LIMIT} में से ${n}`,
    over: 'Instagram के लिए थोड़ा लंबा है।',
    fit: 'छोटा करें',
    read: 'पूरा श्लोक पढ़ें',
    handle: 'aapka_naam',
    preview: 'आपका बायो ऐसा दिखेगा',
    options: 'बायो विकल्प',
  },
}

/** The bio text, one idea per line: Sanskrit, then meaning and source, then the reader's own line. */
export function composeBio(line: BioLine, o: Options): string {
  const first = [o.accent, o.script === 'iast' && line.iast ? line.iast : line.sa].filter(Boolean).join(' ')
  const second = [o.meaning ? line.meaning : '', o.source ? (o.meaning ? `(${line.src})` : line.src) : '']
    .filter(Boolean)
    .join(' ')
  return [first, second, o.about.trim()].filter(Boolean).join('\n')
}

const handleFrom = (about: string, fallback: string): string => {
  const word = about.trim().split(/[\s·|,]+/)[0] ?? ''
  const slug = word.toLowerCase().replace(/[^a-z0-9._]/g, '')
  return slug.length >= 2 ? slug : fallback
}

export default function BioMaker({ heading, sub, moods, lines, locale, pageKey, startId }: BioMakerProps) {
  const t = T[locale]
  const uid = useId()
  const pools = useMemo(
    () =>
      Object.fromEntries(
        moods.map((m) => {
          const pool = lines.filter((l) => l.moments.some((x) => m.moments.includes(x)))
          // Lines that leave room for a name or city come first; rank order is kept inside each group.
          const roomy = pool.filter((l) => fullLength(l) <= ROOMY)
          return [m.id, [...roomy, ...pool.filter((l) => fullLength(l) > ROOMY)]]
        }),
      ) as Record<string, BioLine[]>,
    [moods, lines],
  )
  const usable = moods.filter((m) => pools[m.id]?.length)
  const startMood = startId ? usable.find((m) => pools[m.id].some((l) => l.id === startId)) : undefined
  const [moodId, setMoodId] = useState((startMood ?? usable[0])?.id ?? '')
  const [index, setIndex] = useState(startMood ? pools[startMood.id].findIndex((l) => l.id === startId) : 0)
  const [o, setO] = useState<Options>({ script: 'deva', meaning: false, source: true, accent: '', about: '' })
  const [copied, setCopied] = useState(false)
  const [sheet, setSheet] = useState<SheetAction | null>(null)

  // Start in the script the reader chose site-wide (ScriptToggle sets data-script on <html>).
  useEffect(() => {
    if (document.documentElement.getAttribute('data-script') === 'iast') setO((p) => ({ ...p, script: 'iast' }))
  }, [])

  if (!usable.length) return null

  const pool = pools[moodId] ?? []
  const line = pool[index % pool.length]
  const bio = composeBio(line, o)
  const chars = bio.length
  const over = chars > BIO_LIMIT

  const change = (next: Partial<Options>) => {
    setO((p) => ({ ...p, ...next }))
    setCopied(false)
  }

  const pickMood = (m: BioMood) => {
    if (m.id === moodId) return
    setMoodId(m.id)
    setIndex(0)
    setCopied(false)
    trackEvent(EVENTS.BioMoodSelected, { mood: m.id })
  }

  const another = () => {
    const next = (index + 1) % pool.length
    setIndex(next)
    setCopied(false)
    trackEvent(EVENTS.BioAnotherClicked, { mood: moodId, item_id: pool[next].id, item_type: 'quote' })
  }

  const toggle = (option: 'meaning' | 'source') => {
    const to = !o[option]
    change({ [option]: to } as Partial<Options>)
    trackEvent(EVENTS.BioOptionToggled, { option, to })
  }

  const setScript = (script: Script) => {
    if (script === o.script) return
    change({ script })
    trackEvent(EVENTS.BioOptionToggled, { option: 'script', to: script })
  }

  const setAccent = (accent: string) => {
    if (accent === o.accent) return
    change({ accent })
    trackEvent(EVENTS.BioAccentSelected, { accent: accent || 'none' })
  }

  /** Drops the meaning, then the source, until the bio fits (the reader's own line stays). */
  const fit = () => {
    let next = { ...o }
    if (next.meaning && composeBio(line, next).length > BIO_LIMIT) next = { ...next, meaning: false }
    if (next.source && composeBio(line, next).length > BIO_LIMIT) next = { ...next, source: false }
    change({ meaning: next.meaning, source: next.source })
    trackEvent(EVENTS.BioOptionToggled, { option: 'fit', to: `meaning:${next.meaning},source:${next.source}` })
  }

  const copy = async () => {
    loadNextStepSheet().catch(() => {})
    const ok = await writeClipboard(bio)
    if (!ok) {
      showToast(t.failed)
      return
    }
    setCopied(true)
    trackEvent(EVENTS.BioCopied, {
      item_id: line.id,
      item_type: 'quote',
      mood: moodId,
      chars,
      over_limit: over,
      script: o.script,
      meaning: o.meaning,
      source: o.source,
      accent: o.accent || 'none',
      has_about: Boolean(o.about.trim()),
      position: (index % pool.length) + 1,
    })
    if (claimFirstAction()) setSheet('copied')
    else showToast(t.copied)
  }

  return (
    <div className="bm" lang={locale}>
      <div className="bm-head">
        <h2 className="bm-title">{heading}</h2>
        <p className="bm-sub">{sub}</p>
      </div>

      <div className="bm-grid">
        <div className="bm-mood">
          <p className="bm-label">{t.mood}</p>
          <div className="bm-chips">
            {usable.map((m) => (
              <button key={m.id} type="button" className="qchip" aria-pressed={m.id === moodId} onClick={() => pickMood(m)}>
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bm-out">
          <figure className="bm-phone" aria-label={t.preview}>
            <div className="bm-profile">
              <span className="bm-avatar" aria-hidden="true" />
              <p className="bm-handle">{handleFrom(o.about, t.handle)}</p>
            </div>
            <p key={`${moodId}-${index}`} className="bm-bio" data-testid="bio-text">
              {bio}
            </p>
            <p className="bm-count" data-over={over ? '' : undefined} aria-live="polite">
              {t.count(chars)}
            </p>
          </figure>
          {over && (
            <p className="bm-warn">
              {t.over}{' '}
              {(o.meaning || o.source) && (
                <button type="button" className="bm-fit" onClick={fit}>
                  {t.fit}
                </button>
              )}
            </p>
          )}

          <div className="bm-actions">
            <button type="button" className="sx-btn sx-btn--primary" onClick={copy}>
              {t.copy}
            </button>
            <button type="button" className="sx-btn sx-btn--secondary" onClick={another}>
              {t.another}
            </button>
          </div>
          <p className="bm-tip" aria-live="polite">
            {copied ? t.tip : ''}
          </p>
          <p className="bm-means">{line.meaning}</p>
          <p className="bm-from">
            {line.from}
            {line.href && (
              <>
                {' · '}
                <a href={line.href} data-mp-location="bio_maker">
                  {t.read}
                </a>
              </>
            )}
          </p>
        </div>

        <div className="bm-opts" role="group" aria-label={t.options}>
          <p className="bm-label">{t.accent}</p>
          <div className="bm-chips bm-accents">
            {ACCENTS.map((a) => (
              <button
                key={a || 'none'}
                type="button"
                className="qchip bm-accent"
                aria-pressed={a === o.accent}
                aria-label={a ? undefined : t.none}
                onClick={() => setAccent(a)}
              >
                {a || t.none}
              </button>
            ))}
          </div>

          <div className="bm-switches">
            <div className="bm-seg" role="group" aria-label="Script">
              <button type="button" aria-pressed={o.script === 'deva'} onClick={() => setScript('deva')} lang="sa">
                {t.deva}
              </button>
              <button type="button" aria-pressed={o.script === 'iast'} onClick={() => setScript('iast')}>
                {t.iast}
              </button>
            </div>
            <button type="button" className="qchip bm-check" aria-pressed={o.meaning} onClick={() => toggle('meaning')}>
              <span className="bm-tick" aria-hidden="true" />
              {t.meaning}
            </button>
            <button type="button" className="qchip bm-check" aria-pressed={o.source} onClick={() => toggle('source')}>
              <span className="bm-tick" aria-hidden="true" />
              {t.source}
            </button>
          </div>

          <label className="bm-label" htmlFor={`${uid}-about`}>
            {t.about}
          </label>
          <input
            id={`${uid}-about`}
            className="bm-input"
            type="text"
            maxLength={60}
            autoComplete="off"
            placeholder={t.placeholder}
            value={o.about}
            onChange={(e) => change({ about: e.target.value })}
            aria-describedby={`${uid}-hint`}
          />
          <p id={`${uid}-hint`} className="bm-hint">
            {t.aboutHint}
          </p>
        </div>

      </div>

      {sheet && <NextStepSheet action={sheet} locale={locale} pageKey={pageKey} onClose={() => setSheet(null)} />}
    </div>
  )
}
