'use client'

import React, { useState } from 'react'
import Icon from './Icon'
import { VerseFace } from './VerseScreen'
import { Cta, TryToday } from './parts'
import { beatLine, lastStoryDay } from '@/lib/onboarding/arcCopy'
import type { FullDay, PreviewDay } from '@/lib/onboarding/types'

/**
 * The week, after Day 1, when it could not be saved to /plan. It is free: all seven days open, each one
 * tapped open to its Sanskrit, what it says and what it says to them. While
 * the week is opening (or if that fails), Day 1 is open and the rest show as
 * on the week screen.
 */
export default function PlanScreen({
  days,
  preview,
  hook,
  weekTitle,
  open: paid,
  loading,
  error,
  emailedTo,
  planToken,
  daily,
  onRetry,
}: {
  days: FullDay[] | null
  preview: PreviewDay[] | null
  hook: { sanskrit: string | null; line: string; ref: string | null } | null
  weekTitle: string | null
  open: boolean
  loading: boolean
  error: string | null
  emailedTo: string | null
  planToken?: string | null
  daily?: boolean
  onRetry: () => void
}) {
  const [open, setOpen] = useState<number>(1)
  const list: (FullDay | (PreviewDay & { locked: true }))[] = paid && days ? days : (preview ?? []).map((d) => ({ ...d, locked: true as const }))
  const closing = lastStoryDay(list)
  return (
    <>
      <div className="ob-scroll">
        <div className="ob-hero">
          <div className="ob-logo-slot" aria-hidden="true" />
          <h1 className="ob-title ob-rise ob-fit" style={{ '--d': '0ms' } as React.CSSProperties}>
            <span>Your seven</span>
            <em>days</em>
          </h1>
          <p className="ob-sub ob-rise" style={{ '--d': '180ms' } as React.CSSProperties}>
            {paid ? (daily ? 'Your week is yours, free. One a day is enough: a new day comes to your inbox each morning.' : 'Your week is yours, free. One a day is enough: open each on its morning.') : loading ? 'Opening your week…' : 'Day 1 is open. The rest of your week is a moment away.'}
          </p>
          {weekTitle && (
            <p className="ob-week-chip ob-rise" style={{ '--d': '320ms' } as React.CSSProperties}>
              <b>Your week</b><i /><span>{weekTitle}</span>
            </p>
          )}
        </div>
        <div className="ob-plan-list">
          {list.map((d, i) => {
            const locked = 'locked' in d && d.day !== 1
            const isOpen = !locked && open === d.day
            const full = 'sanskrit' in d ? d : null
            const isStory = d.beat === 'story'
            const face = d.day === 1 && hook ? hook : full ? { sanskrit: full.sanskrit, line: full.line, ref: full.ref } : null
            return (
              <div key={d.day} className={`ob-plan-day ob-card-in${isStory ? ' is-story' : ''}${locked ? ' is-locked' : ''}${isOpen ? ' is-open' : ''}`} style={{ '--d': `${400 + i * 90}ms` } as React.CSSProperties}>
                <button type="button" className="ob-plan-head" onClick={() => !locked && setOpen(isOpen ? 0 : d.day)} aria-expanded={isOpen} disabled={locked}>
                  <b>Day {d.day}</b>
                  <span>{beatLine(d.beat, 'struggle', d.day === closing)}</span>
                  <i />
                  {locked ? <Icon name="lock" size={14} /> : <span className="ob-plan-caret" aria-hidden="true">{isOpen ? '−' : '+'}</span>}
                </button>
                {!isOpen && <p className={`ob-plan-line${locked && !isStory ? ' is-glimpse' : ''}`}>{d.line}</p>}
                {isOpen && (
                  <div className="ob-plan-body">
                    {isStory && full?.story ? (
                      <>
                        <p className="ob-story-title">{full.story.title ?? full.line}</p>
                        {full.story.summary && <p className="ob-plan-meaning">{full.story.summary}</p>}
                        {(full.forYou || full.story.lesson) && (
                          <div className="ob-for-you"><span className="ob-eyebrow">For you</span><p>{full.forYou || full.story.lesson}</p></div>
                        )}
                        {full.ref && <p className="ob-ref">{full.ref}</p>}
                      </>
                    ) : (
                      <>
                        {face && <VerseFace verse={face} />}
                        {full?.meaning && <><span className="ob-eyebrow">What it says</span><p className="ob-plan-meaning">{full.meaning}</p></>}
                        {full?.forYou && <div className="ob-for-you"><span className="ob-eyebrow">For you</span><p>{full.forYou}</p></div>}
                        {full?.today && <TryToday text={full.today} />}
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
        {paid && (
          <p className="ob-plan-foot">
            {daily && emailedTo ? (
              <>Day 1 is in your inbox at <b>{emailedTo}</b>. Day 2 arrives there tomorrow morning, around 7, and one each morning after.</>
            ) : daily ? (
              <>Your week is saved. A new day comes to your inbox each morning, around 7.</>
            ) : emailedTo ? (
              <>Your week is in your inbox at <b>{emailedTo}</b>, and saved in this browser.</>
            ) : (
              'Your week is saved in this browser.'
            )}
          </p>
        )}
        {error && <p className="ob-error" role="alert">{error}</p>}
      </div>
      {!paid ? (
        <Cta delay={700} busy={loading} onClick={onRetry}>{loading ? 'Opening your week' : 'Open my week'}</Cta>
      ) : (
        <div className="ob-foot ob-rise" style={{ '--d': '700ms' } as React.CSSProperties}>
          <a className="ob-cta ob-cta-link" href={planToken ? `/plan?t=${planToken}` : '/'}>
            <span className="ob-cta-live" aria-hidden="true" />
            <span className="ob-cta-label">{planToken ? 'Open my plan page' : 'Back to Wisdom'}</span>
          </a>
          <div className="pv-actions">
            <a className="pv-link" href="/start?new=1&ref=start_plan_new">
              <Icon name="sparkle" size={16} />
              <span>Start a new plan</span>
            </a>
            {planToken && (
              <a className="pv-link" href="/"><span>Back to Wisdom</span></a>
            )}
          </div>
        </div>
      )}
    </>
  )
}
