'use client'

import React from 'react'
import { emotionById } from '@/lib/onboarding/profile'
import { situationArt } from '@/lib/onboarding/situations'

/**
 * Whose week this is: the feeling they chose, as its medallion, with the situation they tapped tucked against its lower
 * right, in the logo's place on every screen after the note (the app's ChosenMedallions). With `orbit`, a slow ring with
 * one point of light goes round them while the search runs, and each `pulse` sends a ripple out (Ob05_FindingScreen).
 */
export default function Medallions({ emotion, situation, orbit = false, pulse = 0 }: { emotion?: string; situation?: string; orbit?: boolean; pulse?: number }) {
  const feel = emotionById(emotion)
  if (!feel) return <div className="ob-logo-slot" aria-hidden="true" />
  return (
    <div className={`ob-medals tone-${feel.tone}${orbit ? ' has-orbit' : ''}`} aria-hidden="true">
      {orbit && pulse > 0 && <span key={pulse} className="ob-orbit-ripple" />}
      {orbit && <span className="ob-orbit"><i /></span>}
      <span className="ob-medals-feel"><img src={feel.art} alt="" width={64} height={64} /></span>
      {situation && <span className="ob-medals-sit"><img src={situationArt(situation)} alt="" width={36} height={36} /></span>}
    </div>
  )
}
