'use client'

import React, { useRef, useState } from 'react'
import Icon from './Icon'
import Listen, { type ListenHandle } from './Listen'
import Medallions from './Medallions'
import SandReveal from './SandReveal'
import Veiled from './Veiled'
import { Cta } from './parts'
import { haptic, reducedMotion } from './motion'
import { beatLine, day1Sub, NOT_QUITE, RECOGNITION, type NotQuiteReason } from '@/lib/onboarding/arcCopy'
import { devaLayout } from '@/lib/onboarding/devaLines'
import type { BlockKind } from '@/lib/onboarding/listenScript'
import { emotionById, verseHeadline, type NeedId, type StageId } from '@/lib/onboarding/profile'
import { situationLine, situationShort } from '@/lib/onboarding/situations'
import type { FullDay, Narration, PreviewDay } from '@/lib/onboarding/types'

/**
 * The payoff (wisdom/app/screens/onboarding/Ob06_VersesScreen.tsx). The header is their two answers; the verse lies under
 * sand. Brushed away, their own words come back with what the verse sees in them, then one question (does this sound like
 * you?), tomorrow under glass, and the verse word by word. Listening is the next step, never automatic: while it plays the
 * card follows the voice. After it, or past it, the week by email (the app asks for the Day 2 reminder here).
 */
export type Day1Answer = { answer: 'yes' | 'not_quite'; reason?: NotQuiteReason }

export default function VerseScreen({
  hook,
  preview,
  emotion,
  situation,
  stages,
  need,
  note,
  seen = false,
  answer: saved,
  nextLabel,
  skipLabel,
  listen,
  onRevealed,
  onListened,
  onAnswer,
  onDone,
}: {
  hook: FullDay | null
  preview: PreviewDay[] | null
  emotion?: string
  situation?: { id: string; label: string }
  stages: StageId[]
  need?: NeedId
  note?: string
  seen?: boolean
  answer?: Day1Answer
  /** The button once they have listened, or chosen not to. */
  nextLabel: string
  skipLabel: string
  listen: (() => Promise<Narration>) | null
  onRevealed?: () => void
  onListened?: () => void
  onAnswer: (a: Day1Answer) => void
  onDone: (p: { listened: boolean }) => void
}) {
  const [revealed, setRevealed] = useState(!hook || seen)
  const [started, setStarted] = useState(false)
  const [noAudio, setNoAudio] = useState(false)
  const [part, setPart] = useState<BlockKind | null>(null)
  const [asking, setAsking] = useState(false)
  const [answer, setAnswer] = useState<Day1Answer | undefined>(saved)
  const player = useRef<ListenHandle>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const card = useRef<HTMLDivElement>(null)

  const feel = emotionById(emotion)
  const copy = verseHeadline(stages, need, feel, situation ? situationShort(situation.id, situation.label) : null)
  const own = note?.trim()
  const heard = own ? (own.length > 160 ? `${own.slice(0, 157).replace(/\s+\S*$/, '')}…` : own)
    : situation ? situationLine(situation.id, situation.label) : feel?.line ?? null
  const insight = hook?.forYou?.trim() || null
  const words = hook?.words ?? []
  const day2 = preview?.find((d) => d.day === 2)
  const turn = preview?.find((d) => d.beat === 'steady')
  const canListen = !!hook && !!listen && !noAudio
  const listenNext = canListen && !started

  const toCard = () => scroller.current?.scrollTo({ top: Math.max(0, (card.current?.offsetTop ?? 0) - 92), behavior: reducedMotion() ? 'auto' : 'smooth' })
  const reply = (a: Day1Answer) => { haptic(12); setAnswer(a); onAnswer(a) }
  const rise = (d: number) => ({ '--d': seen ? '0ms' : `${d}ms`, '--dy': '12px' }) as React.CSSProperties

  const face = hook && <VerseFace verse={hook} lit={part} />
  return (
    <>
      <div className="ob-scroll" ref={scroller}>
        <div className="ob-hero">
          <Medallions emotion={emotion} situation={situation?.id} />
          <h1 className="ob-title ob-rise ob-fit" style={{ '--d': '0ms', '--len': Math.max(copy.title.length, copy.accent.length) } as React.CSSProperties}>
            {hook ? <><span>{copy.title}</span><em>{copy.accent}</em></> : <span>Your verse</span>}
          </h1>
          <p className="ob-sub ob-rise" style={{ '--d': '180ms' } as React.CSSProperties}>
            {hook ? day1Sub(hook.speaker) : "We couldn't bring it in just now. Please try again in a moment."}
          </p>
        </div>
        {hook && (
          <>
            <p className="ob-source ob-rise" style={{ '--d': '400ms' } as React.CSSProperties}><b>Day 1</b>{hook.text && <><i /><span>{hook.text}</span></>}</p>
            <div ref={card} className="ob-verse-wrap ob-rise" style={{ '--d': '500ms', '--dy': '32px' } as React.CSSProperties}>
              {seen ? <div className="ob-sand is-revealed is-still"><div className="ob-sand-card">{face}</div></div>
                : <SandReveal onRevealed={() => { setRevealed(true); onRevealed?.(); setTimeout(toCard, 720) }}>{face}</SandReveal>}
            </div>
          </>
        )}
        {hook && listen && (
          <div className={`ob-after${revealed ? ' is-in' : ''}`} style={{ '--d': '720ms' } as React.CSSProperties} aria-hidden={!revealed}>
            {!noAudio && (
              <Listen
                ref={player} load={listen} prefetch invite
                track={{ page: 'Start', item_id: hook.id, day: 1, source: 'onboarding' }}
                onStart={() => { setStarted(true); onListened?.(); toCard() }}
                onPart={setPart}
                onError={() => setNoAudio(true)}
              />
            )}
          </div>
        )}
        {hook && revealed && (
          <>
            {(heard || insight) && (
              <div className={`ob-heard ob-rise${part === 'for_you' ? ' is-lit' : ''}`} style={rise(1380)}>
                {heard && <><span className="ob-eyebrow">You told us</span><p className="ob-heard-quote">“{heard}”</p></>}
                {heard && insight && <div className="ob-rule" aria-hidden="true"><span /><i /><span /></div>}
                {insight && <><span className="ob-eyebrow">What this verse sees in it</span><p className="ob-heard-insight">{insight}</p></>}
              </div>
            )}

            <div className="ob-ask ob-rise" style={rise(1480)} aria-live="polite">
              {answer?.answer === 'yes' ? (
                <p className="ob-ask-done"><Icon name="check" weight="bold" size={16} /><span>Good. The week builds from here.</span></p>
              ) : answer?.reason === 'wanted_answer' ? (
                <>
                  <p className="ob-ask-title">Day 1 names it. From Day {turn?.day ?? 4}, your week turns to what steadies you.</p>
                  {turn?.line && <Veiled text={turn.line} className="ob-ask-turn" />}
                </>
              ) : answer ? (
                <p className="ob-ask-done"><Icon name="check" weight="bold" size={16} /><span>Thank you for saying. Tomorrow comes at it another way.</span></p>
              ) : asking ? (
                <>
                  <p className="ob-ask-title">What felt off?</p>
                  <div className="ob-ask-reasons">{NOT_QUITE.map((r) => <button key={r.id} type="button" onClick={() => reply({ answer: 'not_quite', reason: r.id })}>{r.label}</button>)}</div>
                </>
              ) : (
                <>
                  <p className="ob-ask-title">{RECOGNITION.ask}</p>
                  <div className="ob-ask-row">
                    <button type="button" className="is-yes" onClick={() => reply({ answer: 'yes' })}>{RECOGNITION.yes}</button>
                    <button type="button" onClick={() => { haptic(); setAsking(true) }}>{RECOGNITION.no}</button>
                  </div>
                </>
              )}
            </div>

            <div className="ob-tomorrow ob-rise" style={rise(1580)}>
              <div><b>Tomorrow</b><span className="ob-lock"><Icon name="lock" size={13} /></span></div>
              <p>{beatLine(day2?.beat ?? 'diagnose')}</p>
              {day2?.line && <Veiled text={day2.line} className="ob-tomorrow-line" />}
            </div>

            {words.length > 0 && (
              <div className="ob-wbw ob-rise" style={rise(1680)}>
                <span className="ob-eyebrow">Word by word</span>
                <WordTiles words={words} />
              </div>
            )}
          </>
        )}
      </div>
      <Cta
        disabled={!revealed}
        delay={480}
        className={listenNext ? 'has-skip' : undefined}
        below={listenNext && revealed ? <button type="button" className="ob-text-link is-skip" onClick={() => onDone({ listened: false })}>{skipLabel}</button> : undefined}
        onClick={() => { if (!revealed) return; if (listenNext) player.current?.play(); else onDone({ listened: started }) }}
      >
        {listenNext ? <><Icon name="play" weight="fill" size={16} /> Listen to your verse</> : nextLabel}
      </Cta>
    </>
  )
}

export function WordTiles({ words }: { words: { sa: string; en: string }[] }) {
  return <div className="ob-wbw-row" tabIndex={0} aria-label="Word by word">{words.map((w, i) => <span key={i}><b lang="sa">{w.sa}</b><small>{w.en}</small></span>)}</div>
}

/** `lit`: the part of the narration being said, so the Sanskrit glows while it is recited and the line while it is read. */
export function VerseFace({ verse, lit = null }: { verse: { sanskrit: string | null; line: string | null; ref: string | null }; lit?: BlockKind | null }) {
  const deva = devaLayout(verse.sanskrit)
  return (
    <div className="ob-face">
      {deva ? (
        <>
          <div className={`ob-deva${lit === 'sanskrit' ? ' is-lit' : ''}`} lang="sa" style={{ fontSize: deva.size, lineHeight: `${deva.lineHeight}px` }}>
            {deva.lines.map((l, i) => <span key={i}>{l}</span>)}
          </div>
          <p className={`ob-meaning${lit === 'line' ? ' is-lit' : ''}`}>{verse.line}</p>
        </>
      ) : (
        <p className="ob-verse-bold">{verse.line}</p>
      )}
      <div className="ob-rule" aria-hidden="true"><span /><i /><span /></div>
      {verse.ref && <p className="ob-ref">{verse.ref}</p>}
    </div>
  )
}
