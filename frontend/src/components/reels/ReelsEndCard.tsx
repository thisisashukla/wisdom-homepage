'use client'

/** After the last reel: how much they liked it, what stayed, what to change, other chapters; then on to the next chapter. */
import { useEffect, useState } from 'react'
import { appStoreUrl, detectPlatform } from '@/lib/app'
import { chapterUrl } from '@/lib/gitaUrls'
import { EVENTS, type EventName } from '@/lib/mixpanel'
import { reelsMemory, rememberReels } from '@/lib/reels'
import type { Locale } from '@/lib/locale'
import { reelsCopy } from './copy'

type Props = {
  chapter: number
  lang: Locale
  active: boolean
  send: (event: EventName, props: Record<string, unknown>) => void
  onAgain: () => void
  onLink: () => void
}

/** The app is iPhone only and in English, so it is offered to iPhone readers outside India. */
const wantsApp = (lang: Locale) => lang === 'en' && detectPlatform() === 'ios' && !/^Asia\/(Kolkata|Calcutta)$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || '')

export default function ReelsEndCard({ chapter, lang, active, send, onAgain, onLink }: Props) {
  const t = reelsCopy(lang)
  const [rating, setRating] = useState(0)
  const [liked, setLiked] = useState<string[]>([])
  const [text, setText] = useState('')
  const [more, setMore] = useState<'yes' | 'no' | null>(null)
  const [askMore, setAskMore] = useState(false)
  const [done, setDone] = useState(false)
  const [app, setApp] = useState(false)
  const tab = active ? undefined : -1

  useEffect(() => {
    const m = reelsMemory(chapter)
    setDone(!!m.rated)
    if (m.more === 'yes' || m.more === 'no') setMore(m.more)
    else setAskMore(true)
    setApp(wantsApp(lang))
  }, [chapter, lang, active])

  const pickMore = (a: 'yes' | 'no') => {
    setMore(a)
    rememberReels(chapter, { more: a })
    if (a !== more) send(EVENTS.ReelsQuestionAnswered, { answer: a, asked_in: 'end_card' })
  }
  const submit = () => {
    send(EVENTS.ReelsFeedbackSubmitted, { rating: rating || null, liked, more_chapters: more, text: text.trim() || null })
    rememberReels(chapter, { rated: true })
    setDone(true)
  }

  return (
    <div className="rp-end">
      <div className="rp-end-in">
        <h2 className="rp-end-title">{t.endTitle(chapter)}</h2>
        <p className="rp-end-line">{t.endLine}</p>

        {done ? (
          <p className="rp-end-thanks" role="status">{t.thanks}</p>
        ) : (
          <form
            className="rp-form"
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <fieldset>
              <legend>{t.rate}</legend>
              <div className="rp-diyas">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" tabIndex={tab} className={n <= rating ? 'is-lit' : ''} aria-pressed={n === rating} aria-label={t.rateN(n)} onClick={() => setRating(n)}>
                    <svg viewBox="0 0 48 48" aria-hidden="true">
                      <path className="rp-flame" d="M24 6c6 7 8 11 8 15a8 8 0 01-16 0c0-4 2-8 8-15z" />
                      <path className="rp-lamp" d="M5 30h38c-2 8-9 12-19 12S7 38 5 30z" />
                    </svg>
                  </button>
                ))}
              </div>
              <div className="rp-ends"><span>{t.rateLow}</span><span>{t.rateHigh}</span></div>
            </fieldset>

            <fieldset>
              <legend>{t.liked} <small>{t.likedHint}</small></legend>
              <div className="rp-chips">
                {t.likedItems.map(([id, label]) => (
                  <button key={id} type="button" tabIndex={tab} aria-pressed={liked.includes(id)} onClick={() => setLiked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))}>{label}</button>
                ))}
              </div>
            </fieldset>

            {askMore && (
              <fieldset>
                <legend>{t.q}</legend>
                <div className="rp-chips">
                  {(['yes', 'no'] as const).map((a) => (
                    <button key={a} type="button" tabIndex={tab} aria-pressed={more === a} onClick={() => pickMore(a)}>{t[a]}</button>
                  ))}
                </div>
              </fieldset>
            )}

            <label className="rp-text">
              <span>{t.change} <small>{t.changeHint}</small></span>
              <textarea rows={2} maxLength={500} tabIndex={tab} value={text} onChange={(e) => setText(e.target.value)} />
            </label>

            <button type="submit" tabIndex={tab} className="sx-btn sx-btn--primary" disabled={!rating && !liked.length && !text.trim()}>{t.send}</button>
          </form>
        )}

        <div className="rp-onward">
          {chapter < 18 && <a href={chapterUrl(chapter + 1, lang)} tabIndex={tab} data-mp-location="reels_next_chapter" onClick={onLink}>{t.nextChapter(chapter + 1)} <span aria-hidden="true">→</span></a>}
          <button type="button" tabIndex={tab} onClick={onAgain}>{t.again}</button>
        </div>
        {app && (
          <div className="rp-app">
            <p>{t.appLine}</p>
            <a href={appStoreUrl('web_reels_end')} tabIndex={tab} data-mp-location="reels_end_app">{t.appBtn}</a>
          </div>
        )}
      </div>
    </div>
  )
}
