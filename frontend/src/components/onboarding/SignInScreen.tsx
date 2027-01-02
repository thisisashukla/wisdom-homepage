'use client'

import React from 'react'
import Icon from './Icon'
import Veiled from './Veiled'
import { GoogleMark } from './parts'
import { LOGO_2X } from '@/lib/onboarding/profile'

/**
 * Tomorrow, by what it is for (the app's "Remind me on Day 2", wisdom/app/screens/onboarding/Ob08_NotifyScreen.tsx). On the
 * web the reminder is an email: the top of a phone tomorrow morning, where Day 2 arrives with its first words and then
 * veils over. Signing in with Google is what sends it, and opens the whole week here.
 */
export default function SignInScreen({ beat, line, onSignIn, busy, error }: { beat: string; line: string | null; onSignIn: () => void; busy: boolean; error: string | null }) {
  const date = new Date(Date.now() + 86_400_000).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const head = beat.charAt(0).toLowerCase() + beat.slice(1)
  return (
    <>
      <div className="ob-hero">
        <div className="ob-logo-slot" aria-hidden="true" />
        <h1 className="ob-title ob-rise ob-fit" style={{ '--d': '0ms', '--len': head.length } as React.CSSProperties}><span>Tomorrow,</span><em>{head}</em></h1>
        <p className="ob-sub ob-rise" style={{ '--d': '180ms' } as React.CSSProperties}>One email each morning, around 7, until your week is done. It&apos;s free.</p>
      </div>
      <div className="ob-morning">
        <div className="ob-morning-phone ob-rise" style={{ '--d': '320ms', '--dy': '40px' } as React.CSSProperties} role="img" aria-label={`Tomorrow at 7: an email from Wisdom. Day 2, ${beat}.`}>
          <span className="ob-morning-island" />
          <span className="ob-morning-date">{date}</span>
          <span className="ob-morning-clock">7:00</span>
          <div className="ob-morning-note">
            <img src={LOGO_2X} alt="" width={36} height={36} />
            <div>
              <p><span>Wisdom  ·  Day 2</span><small>now</small></p>
              <b>{beat}</b>
              {line ? <Veiled text={line} className="ob-morning-line" /> : <p className="ob-morning-line">Your next verse is ready.</p>}
            </div>
          </div>
        </div>
      </div>
      <div className="ob-foot ob-rise" style={{ '--d': '1200ms', '--dy': '12px' } as React.CSSProperties}>
        <button type="button" className="ob-google" onClick={onSignIn} disabled={busy}>
          <GoogleMark />
          <span>{busy ? 'One moment' : 'Email me with Google'}</span>
        </button>
        {error && <p className="ob-error" role="alert">{error}</p>}
        <p className="ob-privacy">
          <Icon name="lock" weight="bold" size={12} />
          <span>Only your plan. No marketing email, and we never post anything.</span>
        </p>
      </div>
    </>
  )
}
