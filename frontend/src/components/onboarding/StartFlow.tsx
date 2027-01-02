'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getRedirectResult } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { useAuth } from '@/context/AuthContext'
import { EVENTS, trackEvent } from '@/lib/mixpanel'
import { beginOnboarding, clientFor, emotionTrail, newRequestId, noteEmotionTap, rememberAnswers } from '@/lib/onboarding/trace'
import { api, API_TIMEOUT, ApiError, identify, signInWithGoogle, takePending } from '@/lib/funnelClient'
import { situationById } from '@/lib/app'
import { AGES, AGE_ART, LOGO_2X, STAGE_ART, emotionById, stagesFor, type AgeId, type NeedId, type StageId } from '@/lib/onboarding/profile'
import { SITUATION_PRESET, situationArt, situationShort, type Chip } from '@/lib/onboarding/situations'
import { beatLine } from '@/lib/onboarding/arcCopy'
import { aiConsent, setAiConsent } from '@/lib/onboarding/aiConsent'
import { looksLikeCrisis, OFFLINE_SAFETY } from '@/lib/onboarding/safety'
import { plansFor, type LibraryPlan } from '@/lib/onboarding/libraryPicks'
import type { FullDay, HookOut, Narration, Pipeline, PlanOutline, PreviewDay, Safety, WeekOut } from '@/lib/onboarding/types'
import { springVars, reducedMotion } from './motion'
import { BackButton } from './parts'
import SplashScreen from './SplashScreen'
import ChoiceScreen from './ChoiceScreen'
import FeelingScreen from './FeelingScreen'
import NoteScreen from './NoteScreen'
import ConsentSheet from './ConsentSheet'
import SignInScreen from './SignInScreen'
import FindingScreen, { type FindChip } from './FindingScreen'
import VerseScreen, { type Day1Answer } from './VerseScreen'
import WeekScreen from './WeekScreen'
import LibraryScreen from './LibraryScreen'
import PlanScreen from './PlanScreen'
import WelcomeScreen from './WelcomeScreen'
import BackScreen from './BackScreen'
import { findMyPlan, keepToken, plansHad, rememberPlan, type PlanSummary } from '@/lib/planClient'

/**
 * The Wisdom app's onboarding, on the web (every device, iPhone included): the same screens, copy and motion as
 * wisdom/app/screens/onboarding at 3.0.2, the same order and the same backend calls (lib/server/startShared.ts). Age, life
 * stage, feeling (in their own word), the situation they tap and their own words, the AI question, "Curating your plan",
 * the week with every day sealed, then Day 1 brushed open and spoken.
 *
 * Where the web differs: the Day 2 reminder is an email, so the app's reminder screen is where they sign in with Google;
 * that opens the whole free week (no paywall), saves it (web_plans) and starts the emails: Day 1 now, then one
 * day each morning around 7. Then the reading plans unwrap, and "Begin my week" goes to /plan?t=…, on any device.
 *
 * /start?new=1 starts a fresh week; with &same=1 it goes on with what the last one was about. Anyone not mid-onboarding is
 * first looked up (this browser's plan, else their account's): with a plan they get the fork (BackScreen) instead of the
 * questions again. The phone-hours screen is out of the flow, as in the app. The logo is drawn once by this shell and never
 * moves; after the note, their own medallions take its place.
 */
type Step = 'back' | 'splash' | 'age' | 'stage' | 'feeling' | 'note' | 'signin' | 'finding' | 'verse' | 'week' | 'library' | 'welcome' | 'plan'
type Answers = { age?: AgeId; stages: StageId[]; need?: NeedId; emotion?: string; situation?: Chip; note?: string; noteSource?: 'voice' | 'text' }
type Results = {
  hook?: FullDay | null
  outline?: PlanOutline | null
  safety?: Safety | null
  day1?: string | null // Day 1, sealed: goes back with the calls for the week and for Listen
  preview?: PreviewDay[] | null
  weeks?: string[]
  sealed?: string
  days?: FullDay[] | null
  paid?: boolean
  seen?: boolean
  answer?: Day1Answer // "Does this sound like you?"
  emailedTo?: string | null
  planToken?: string | null // the saved plan (/plan?t=…), when saving worked
  daily?: boolean // morning emails are on for it
}
type Saved = { v: 2; step: Step; answers: Answers; results: Results; at: number }

const KEY = 'wisdom_start_v1'
const BACK: Partial<Record<Step, Step>> = { age: 'splash', stage: 'age', feeling: 'stage', note: 'feeling', signin: 'verse', finding: 'note', week: 'note', verse: 'week' }
/** Screens that show their medallions where the logo was. */
const OWN_TOP: Step[] = ['finding', 'week', 'verse']
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const MONTH = 30 * 24 * 3600 * 1000
/** What this browser kept. Before the v2 plans a visit was saved as v1: its answers still hold, its verse and week do not. */
const load = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null') as (Omit<Saved, 'v' | 'step'> & { v: number; step: string }) | null
    if (!s || Date.now() - s.at > MONTH) return null
    if (s.v === 2) return s as Saved
    if (s.v !== 1) return null
    const { age, stages, need, emotion, note, noteSource } = s.answers
    const answers: Answers = { age, stages: stages ?? [], need, emotion, note, noteSource }
    if (s.results?.paid) return { v: 2, step: 'plan', answers, results: s.results, at: s.at }
    const step: Step = ['splash', 'back', 'age', 'stage', 'feeling'].includes(s.step) ? (s.step as Step) : emotion ? 'note' : 'feeling'
    return { v: 2, step, answers, results: {}, at: s.at }
  } catch {
    return null
  }
}

export default function StartFlow() {
  const { user, loading: authLoading } = useAuth()
  const [step, setStep] = useState<Step>('splash')
  const [answers, setAnswers] = useState<Answers>({ stages: [] })
  const [results, setResults] = useState<Results>({})
  const [leaving, setLeaving] = useState(false)
  const [logoUp, setLogoUp] = useState(false)
  const [logoShift, setLogoShift] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [safetyOpen, setSafetyOpen] = useState(false)
  const [pipe, setPipe] = useState<Pipeline | null>(null)
  const weekReq = useRef<Promise<WeekOut | null> | null>(null)
  const [weekFailed, setWeekFailed] = useState(false)
  const [asking, setAsking] = useState<(() => void) | null>(null) // the AI question is up; what to do once they say
  const [library, setLibrary] = useState<LibraryPlan[] | null>(null)
  const logo = useRef<HTMLDivElement>(null)
  const [vars, setVars] = useState<Record<string, string>>({})
  useEffect(() => setVars(springVars()), [])
  const entry = useRef<{ ref: string | null; situation: string | null }>({ ref: null, situation: null })
  // Someone who already has a plan (this browser's, or their account's): /start asks before starting another.
  const [existing, setExisting] = useState<PlanSummary | null>(null)
  const [checking, setChecking] = useState(true)
  const lookup = useRef<{ legacy: Saved | null; fresh: boolean } | null>(null)
  const freshRef = useRef<boolean | null>(null)
  const sameRef = useRef(false)
  const stepRef = useRef(step)
  stepRef.current = step
  const answersRef = useRef(answers)
  answersRef.current = answers
  const resultsRef = useRef(results)
  resultsRef.current = results

  // Resume: a returning visitor lands where they were (a fresh start begins at the splash).
  useEffect(() => {
    const s = load()
    const q = new URLSearchParams(window.location.search)
    const sit = q.get('s')
    const preset: Partial<Answers> = {}
    const situation = situationById(sit)
    if (situation) {
      const guess = SITUATION_PRESET[situation.id]
      if (guess) {
        preset.emotion = guess.emotion
        preset.need = emotionById(guess.emotion)?.need
        preset.situation = guess.chip
      }
    }
    entry.current = { ref: q.get('ref') ?? q.get('src') ?? null, situation: situation?.id ?? null }
    // Read once: the URL is tidied below, and effects can run twice (React dev).
    if (freshRef.current === null) { freshRef.current = q.get('new') === '1'; sameRef.current = q.get('same') === '1' }
    const fresh = freshRef.current
    const same = sameRef.current
    if (fresh) {
      // "Start a new plan" (from /plan): keep age and life stage, ask the rest again. The new week replaces the old one.
      q.delete('new')
      q.delete('same')
      window.history.replaceState(null, '', `${window.location.pathname}${q.toString() ? `?${q}` : ''}`)
    }
    const finished = !!s?.results.paid // a week already opened (older visits kept it here)
    const inProgress = !!s && !finished && s.step !== 'splash' && s.step !== 'back'
    if (fresh && s?.answers.age && (!same || s.answers.emotion)) {
      // "Keep going with it": the same feeling and situation, straight to "how is it now". Their old note is not carried over.
      const keep = same ? { need: s.answers.need, emotion: s.answers.emotion, situation: s.answers.situation } : {}
      setAnswers({ age: s.answers.age, stages: s.answers.stages ?? [], ...keep, ...preset })
      setResults({})
      setStep(same ? 'note' : 'feeling')
      setLogoUp(true)
    } else if (fresh) {
      // Age and life stage may be on their account's plan (another device): look before asking again.
      setAnswers((a) => ({ ...a, ...preset }))
      lookup.current = { legacy: null, fresh: true }
    } else if (s && inProgress && s.results.hook && ['verse', 'week', 'signin', 'library', 'welcome'].includes(s.step)) {
      setAnswers(s.answers)
      setResults(s.results)
      setStep(s.step === 'library' || s.step === 'welcome' ? 'plan' : s.step)
      setLogoUp(true)
    } else if (s && inProgress) {
      setAnswers({ ...s.answers, ...preset })
      setStep(['finding', 'signin', 'verse', 'week', 'library', 'welcome'].includes(s.step) ? 'note' : s.step)
      setLogoUp(true)
    } else {
      // Not mid-onboarding: do they already have a plan? (Splash waits for the answer.)
      setAnswers((a) => ({ ...a, ...(finished && s ? { age: s.answers.age, stages: s.answers.stages } : {}), ...preset }))
      lookup.current = { legacy: finished ? s : null, fresh: false }
    }
    if (!lookup.current) setChecking(false)
    // One id for this onboarding, on every event from here on and on every backend call (lib/onboarding/trace.ts).
    beginOnboarding(fresh || !s || s.step === 'splash' || s.step === 'back' || finished)
    trackEvent(EVENTS.OnboardingViewed, { page: 'Start', source: entry.current.ref ?? 'direct', situation: sit ?? null, resumed: !!s && !fresh, new_plan: fresh })
  }, [])

  // The plan lookup (after auth settles, so a signed-in visitor is found on any device). At most ~3 s on the logo.
  useEffect(() => {
    const l = lookup.current
    if (!l || authLoading) return
    lookup.current = null
    Promise.race([findMyPlan(), sleep(3000).then(() => null)]).then((p) => {
      if (stepRef.current !== 'splash') return // they already began
      const plan = p && p.status !== 'replaced' ? p : null
      rememberPlan(plan?.slug)
      if (l.fresh) {
        if (plan?.age) {
          const word = sameRef.current ? emotionById(plan.feeling) : undefined
          const sit = word && plan.situation ? { id: plan.situation, label: situationShort(plan.situation) } : undefined
          setAnswers((a) => ({ ...(word ? { emotion: word.id, need: word.need, situation: sit } : {}), ...a, age: plan.age as AgeId, stages: (plan.stages ?? []) as StageId[] }))
          setStep(word ? 'note' : 'feeling')
          setLogoUp(true)
        }
      } else if (plan) {
        setExisting(plan)
        setAnswers((a) => ({ ...a, age: (plan.age as AgeId) ?? a.age, stages: plan.stages?.length ? (plan.stages as StageId[]) : a.stages }))
        setStep('back')
        setLogoUp(true)
        trackEvent(EVENTS.PlanForkViewed, { page: 'Start', day: plan.unlocked, complete: plan.complete, situation: entry.current.situation, signed_in: !!auth.currentUser })
      } else if (l.legacy) {
        // A week opened before plans were saved: show it; it is saved once they're signed in (below).
        setAnswers(l.legacy.answers)
        setResults(l.legacy.results)
        setStep('plan')
        setLogoUp(true)
      }
      setChecking(false)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading])

  useEffect(() => {
    try {
      // The fork screen is decided fresh on every visit; never resume into it.
      if (step === 'back') return
      localStorage.setItem(KEY, JSON.stringify({ v: 2, step, answers, results, at: Date.now() } satisfies Saved))
    } catch {}
  }, [step, answers, results])

  const go = useCallback((next: Step, props?: Record<string, unknown>) => {
    trackEvent(EVENTS.OnboardingStepCompleted, { page: 'Start', step, next, ...props })
    if (reducedMotion()) { setStep(next); setError(null); return }
    setLeaving(true)
    setTimeout(() => {
      setStep(next)
      setLogoShift(0)
      setLeaving(false)
      setError(null)
      document.querySelector('.ob-screen')?.scrollTo?.(0, 0)
    }, 180)
  }, [step])

  // ── The backend ──────────────────────────────────────────────────────────
  /** Their answers as every call sends them. Without their yes to the AI, their words stay in this browser. */
  const asked = () => {
    const a = answersRef.current
    const ai = aiConsent() === true
    return {
      age: a.age ?? null, stages: a.stages, feeling: a.emotion ?? null, situation: a.situation?.id ?? null, ai,
      ...(ai && a.note ? { note: a.note, noteSource: a.noteSource } : {}),
      excludePlans: plansHad(),
    }
  }
  const meta = (requestId: string) => clientFor(requestId, { emotion: answersRef.current.emotion, noteWithheld: !!answersRef.current.note && aiConsent() !== true })
  const keep = useCallback((p: Partial<Results>) => {
    resultsRef.current = { ...resultsRef.current, ...p }
    setResults(resultsRef.current)
  }, [])

  const keepNothing = () => { resultsRef.current = {}; setResults({}) }

  // Days 2 to 7, asked for the moment Day 1 is in. One request at a time; null when it failed.
  const loadWeek = useCallback((): Promise<WeekOut | null> => {
    const r = resultsRef.current
    if (!r.day1) return Promise.resolve(null)
    if (weekReq.current) return weekReq.current
    const day1 = r.day1
    const requestId = newRequestId()
    const t0 = Date.now()
    setWeekFailed(false)
    const p: Promise<WeekOut | null> = api<WeekOut>('/api/start/week', { body: { answers: asked(), day1, client: meta(requestId) }, timeoutMs: API_TIMEOUT.plan })
      .then((w) => {
        if (resultsRef.current.day1 === day1) keep({ weeks: w.weeks, preview: w.preview, sealed: w.sealed })
        trackEvent(EVENTS.PlanBuilt, { page: 'Start', request_id: requestId, ok: true, days: w.preview.length, week_ms: Date.now() - t0, plan: resultsRef.current.outline?.slug ?? null })
        return w
      })
      .catch((e) => {
        if (resultsRef.current.day1 === day1) setWeekFailed(true)
        trackEvent(EVENTS.PlanBuilt, { page: 'Start', request_id: requestId, ok: false, days: 0, week_ms: Date.now() - t0, error: e instanceof ApiError ? e.code : 'network' })
        return null
      })
      .finally(() => { if (weekReq.current === p) weekReq.current = null })
    weekReq.current = p
    return p
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keep])

  // Day 1, then the week behind it. The same answers again (back, then forward) keep the verse they were given.
  const askedFor = useRef<string | null>(null)
  const findVerse = useCallback((again = false): Pipeline => {
    const body = asked()
    const key = JSON.stringify(body)
    if (!again && askedFor.current === key && resultsRef.current.hook) {
      const r = resultsRef.current
      const had: HookOut = { hook: r.hook!, matched: null, plan: r.outline ?? null, safety: null, chosenBy: null, reading: null, noneFits: false, day1: r.day1 ?? null }
      const p: Pipeline = { hook: Promise.resolve(had), week: r.preview && r.sealed ? Promise.resolve({ weeks: r.weeks ?? [], preview: r.preview, sealed: r.sealed }) : loadWeek() }
      setPipe(p)
      return p
    }
    askedFor.current = null
    weekReq.current = null
    resultsRef.current = {}
    setResults({})
    const note = answersRef.current.note
    const requestId = newRequestId()
    const t0 = Date.now()
    const hook: Promise<HookOut | null> = api<HookOut>('/api/start/hook', { body: { answers: body, client: meta(requestId) }, timeoutMs: API_TIMEOUT.hook })
      .then((r) => {
        askedFor.current = r.hook ? key : null
        keep({ hook: r.hook, outline: r.plan, safety: r.safety, day1: r.day1 })
        // What the backend made of their answers (labels only), joined to its plan_runs row by request_id.
        trackEvent(EVENTS.VersesGenerated, {
          page: 'Start', request_id: requestId, ok: !!r.hook, matching: 'v2', has_note: !!note, latency_ms: Date.now() - t0, retry: again,
          crisis: r.safety?.kind === 'self_harm', safety: r.safety?.kind ?? null, hook_id: r.hook?.id ?? null,
          plan: r.plan?.slug ?? null, chosen_by: r.chosenBy, reading: r.reading, none_fits: r.noneFits, situation: body.situation,
        })
        if (r.safety?.message) setSafetyOpen(true)
        // They kept their words from the AI, so the server could not see this. Someone should still answer it.
        else if (!body.ai && looksLikeCrisis(note)) { keep({ safety: OFFLINE_SAFETY }); setSafetyOpen(true) }
        return r
      })
      .catch((e) => {
        trackEvent(EVENTS.VersesGenerated, { page: 'Start', request_id: requestId, ok: false, matching: 'v2', latency_ms: Date.now() - t0, retry: again, error: e instanceof ApiError ? e.code : 'network' })
        if (looksLikeCrisis(note)) { keep({ safety: OFFLINE_SAFETY }); setSafetyOpen(true) }
        return null
      })
    const p: Pipeline = { hook, week: hook.then((r) => (r?.hook ? loadWeek() : null)) }
    setPipe(p)
    return p
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keep, loadWeek])

  // Arriving at "Curating" without a request (a resume, a redirect): start it. No sign-in needed yet.
  useEffect(() => {
    if (step === 'finding' && !pipe) findVerse()
    // Back on the week, or Day 1, before the later days came: ask for them again.
    if ((step === 'week' || step === 'verse') && resultsRef.current.day1 && !resultsRef.current.preview) void loadWeek()
  }, [step, pipe, findVerse, loadWeek])

  const listenTo = useCallback(
    () => api<Narration>('/api/start/listen', { body: { answers: asked(), day1: resultsRef.current.day1 }, timeoutMs: 65_000 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // The reading plans unwrap after sign-in; their covers come down while Day 1 is on screen.
  useEffect(() => {
    if (library || !['verse', 'signin', 'library'].includes(step)) return
    api<{ plans: LibraryPlan[] }>('/api/start/library', { timeoutMs: 9000 }).then((r) => r.plans, () => []).then((all) => {
      setLibrary(all)
      plansFor(all, answersRef.current.emotion, resultsRef.current.outline?.slug).slice(0, 6).forEach((p) => { if (p.image) new Image().src = p.image })
    })
  }, [step, library])

  // ── Sign-in ───────────────────────────────────────────────────────────────
  // Signed in after Day 1: the reading plans, then a welcome, while the week opens behind them (and goes to their inbox).
  const afterSignIn = useCallback(() => {
    go('library', { signed_in: true })
    void openWeek()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go])

  // "I already have an account": once signed in, their plan if they have one, else the questions.
  const afterAccount = useCallback(async () => {
    const p = await findMyPlan()
    if (p && p.status !== 'replaced') {
      setExisting(p)
      setAnswers((a) => ({ ...a, age: (p.age as AgeId) ?? a.age, stages: p.stages?.length ? (p.stages as StageId[]) : a.stages }))
      trackEvent(EVENTS.PlanForkViewed, { page: 'Start', day: p.unlocked, complete: p.complete, situation: entry.current.situation, signed_in: true, via: 'have_account' })
      go('back', { have_account: true, has_plan: true })
    } else {
      go(answersRef.current.age ? 'feeling' : 'age', { have_account: true, has_plan: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go])

  useEffect(() => {
    getRedirectResult(auth)
      .then((cred) => {
        if (!cred?.user) return
        identify(cred.user)
        const p = takePending()
        if (p?.source === 'start') {
          trackEvent(EVENTS.OnboardingSigninCompleted, { page: 'Start', method: 'redirect' })
          if (p.next === 'age') void afterAccount()
          else afterSignIn()
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const signIn = async (next: 'plan' | 'age') => {
    setError(null)
    setBusy(true)
    try {
      trackEvent(EVENTS.OnboardingSigninStarted, { page: 'Start', at: next })
      const u = await signInWithGoogle({ source: 'start', next })
      if (!u) return
      trackEvent(EVENTS.OnboardingSigninCompleted, { page: 'Start', method: 'popup' })
      if (next === 'age') void afterAccount()
      else afterSignIn()
    } catch (e) {
      trackEvent(EVENTS.OnboardingSigninFailed, { page: 'Start', at: next, code: (e as { code?: string })?.code || 'unknown' })
      setError('Google sign-in did not go through. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  // ── Week 1 is free: the sealed week opens for its owner once Day 1 is read ──
  const unseal = async () => {
    if (!resultsRef.current.sealed) await loadWeek()
    const sealed = resultsRef.current.sealed
    if (!sealed) throw new Error('no_plan')
    let tz: string | null = null
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || null } catch {}
    const a = answersRef.current
    const plan = await api<{ days: FullDay[]; weeks: string[]; emailed?: boolean; email?: string | null; token?: string | null; daily?: boolean }>('/api/start/unseal', {
      body: { sealed, tz, source: entry.current.ref, situation: a.situation?.id ?? entry.current.situation, feeling: a.emotion ?? a.need ?? null, hookId: resultsRef.current.hook?.id ?? null, age: a.age ?? null, stages: a.stages },
    })
    const emailedTo = plan.emailed ? plan.email ?? null : null
    const planToken = plan.token ?? null
    const daily = !!plan.daily
    if (planToken) keepToken(planToken)
    keep({ days: plan.days, weeks: plan.weeks, paid: true, emailedTo, planToken, daily })
    rememberPlan(plan.days[0]?.plan)
    // What they said of Day 1 before there was a plan to keep it on.
    const said = resultsRef.current.answer
    if (planToken && said) {
      void fetch('/api/plan/mark', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: planToken, d: 1, read: true, feedback: said.answer === 'yes' ? 'helped' : 'not_for_me' }), keepalive: true }).catch(() => {})
    }
  }
  const opening = useRef(false)
  const openWeek = useCallback(async () => {
    if (opening.current) return
    opening.current = true
    setError(null)
    setBusy(true)
    try {
      await unseal()
      trackEvent(EVENTS.OnboardingCompleted, { page: 'Start', outcome: 'free_week', emailed: !!resultsRef.current.emailedTo })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setStep('signin'); return }
      setError(
        e instanceof ApiError && e.status === 410
          ? 'This plan has expired. Start again and we will build a fresh one.'
          : "We couldn't open your week just now. Please try again.",
      )
    } finally {
      opening.current = false
      setBusy(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Back on the plan with the week still sealed (a resume): open it.
  useEffect(() => {
    if (step !== 'plan' || results.paid || !results.hook || opening.current || authLoading) return
    if (user || auth.currentUser) void openWeek()
    else setStep('signin')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, authLoading])

  // Back on a week opened before plans were saved (no token yet): save it now, so it comes by email
  // each morning and opens on any device. Quiet: if it can't be saved, the week still shows as before.
  const upgraded = useRef(false)
  useEffect(() => {
    if (step !== 'plan' || !results.paid || results.planToken || !results.sealed || authLoading || upgraded.current || opening.current) return
    if (!(user || auth.currentUser)) return
    upgraded.current = true
    unseal()
      .then(() => trackEvent(EVENTS.OnboardingCompleted, { page: 'Start', outcome: 'saved_existing_week', emailed: !!resultsRef.current.emailedTo, daily: !!resultsRef.current.daily }))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, authLoading, user, results.paid, results.planToken])

  // ── The answers flying into "Finding your verse" ───────────────────────────
  const chips = useMemo<FindChip[]>(() => {
    const a = answers
    const out: FindChip[] = []
    const ageLabel = AGES.find((x) => x.id === a.age)?.label
    if (a.age) AGE_ART[a.age].forEach((src, i) => out.push({ key: `age${i}`, src, label: i === 0 ? `Age ${ageLabel ?? ''}` : '' }))
    a.stages.forEach((id) => {
      const src = STAGE_ART[id]
      if (src) out.push({ key: `st-${id}`, src, label: stagesFor(a.age).find((x) => x.id === id)?.label ?? id })
    })
    const word = emotionById(a.emotion)
    if (word) out.push({ key: 'feel', src: word.art, label: word.label })
    if (a.situation) out.push({ key: 'sit', src: situationArt(a.situation.id), label: situationShort(a.situation.id, a.situation.label) })
    if (a.note?.trim() && aiConsent() === true) out.push({ key: 'note', icon: 'quote', label: 'Your own words' })
    return out.slice(0, 10)
  }, [answers])

  const back = BACK[step]
  const weekTitle = (results.weeks?.[0] || results.outline?.title || '').trim() || null
  const signedIn = !!(user || auth.currentUser)
  const word = emotionById(answers.emotion)
  const day2 = results.preview?.find((d) => d.day === 2)
  const plans = useMemo(() => (library ? plansFor(library, answers.emotion, results.outline?.slug) : null), [library, answers.emotion, results.outline?.slug])
  // Nothing to unwrap: step aside, as if the screen weren't there.
  useEffect(() => { if (step === 'library' && plans && !plans.length) go('welcome', { library: 'skipped_empty' }) }, [step, plans, go])

  const presetChip = entry.current.situation ? SITUATION_PRESET[entry.current.situation]?.chip : undefined
  // Whether Day 1 was already uncovered when this screen opened: uncovering it now must not swap the sand for a still card.
  const verseAt = useRef(Date.now())
  const seenRef = useRef<{ step: Step; seen: boolean }>({ step, seen: false })
  if (seenRef.current.step !== step) seenRef.current = { step, seen: !!results.seen }
  const seenAtOpen = seenRef.current.seen

  let screen: React.ReactNode = null
  switch (step) {
    case 'splash':
      // While we look for an existing plan (≤ 3 s), only the background shows: no splash that then jumps away.
      screen = checking ? null : (
        <SplashScreen
          logoTarget={() => logo.current?.getBoundingClientRect() ?? null}
          onLanded={() => setLogoUp(true)}
          onBegin={() => go('age')}
          onHaveAccount={() => (user ? void afterAccount() : signIn('age'))}
        />
      )
      break
    case 'back':
      screen = existing ? (
        <BackScreen
          plan={existing}
          name={(user ?? auth.currentUser)?.displayName ?? null}
          situationLabel={entry.current.situation ? situationById(entry.current.situation)?.label ?? null : null}
          onContinue={() => {
            trackEvent(EVENTS.PlanForkChosen, { page: 'Start', choice: existing.complete ? 'revisit' : 'continue', day: existing.unlocked })
            window.location.assign(`/plan?t=${existing.token}&src=start`)
          }}
          onNew={() => {
            trackEvent(EVENTS.PlanForkChosen, { page: 'Start', choice: existing.complete ? 'new_week' : entry.current.situation ? 'new_for_situation' : 'new_plan', day: existing.unlocked })
            beginOnboarding(true)
            rememberPlan(existing.slug)
            askedFor.current = null
            keepNothing()
            go(answersRef.current.age ? 'feeling' : 'age', { new_plan: true })
          }}
        />
      ) : null
      break
    case 'age':
      screen = (
        <ChoiceScreen<AgeId>
          title="How old" accent="are you?" sub="So your verse fits your stage of life."
          options={AGES} art={AGE_ART}
          initial={answers.age ? [answers.age] : []}
          onToggle={(id) => { setAnswers((a) => ({ ...a, age: id })); trackEvent(EVENTS.OptionSelected, { page: 'Start', question: 'age', option: id }) }}
          onDone={([id]) => { setAnswers((a) => ({ ...a, age: id, stages: a.stages.filter((s) => stagesFor(id).some((o) => o.id === s)) })); rememberAnswers({ age_range: id }); go('stage', { age_range: id }) }}
        />
      )
      break
    case 'stage': {
      const options = stagesFor(answers.age)
      screen = (
        <ChoiceScreen<StageId>
          title="Where are you" accent="in life?" sub="Choose all that apply"
          options={options} art={STAGE_ART} multi
          initial={answers.stages.filter((id) => options.some((o) => o.id === id))}
          onToggle={(id, on) => trackEvent(EVENTS.OptionSelected, { page: 'Start', question: 'life_stage', option: id, selected: on })}
          onDone={(ids) => { setAnswers((a) => ({ ...a, stages: ids })); rememberAnswers({ life_stage: ids }); go('feeling', { life_stage: ids, count: ids.length, age_range: answers.age ?? null }) }}
        />
      )
      break
    }
    case 'feeling':
      screen = (
        <FeelingScreen
          initialEmotion={answers.emotion} initialNeed={answers.need}
          onPick={(e, via) => { noteEmotionTap(e.id); trackEvent(EVENTS.OptionSelected, { page: 'Start', question: 'feeling', option: e.id, need: e.need, tone: e.tone, via }) }}
          onDone={(e) => {
            // A new feeling word offers different situations: the one picked for the old word goes (the one they arrived with stays).
            setAnswers((a) => ({ ...a, need: e.need, emotion: e.id, ...(a.emotion !== e.id && a.situation?.id !== presetChip?.id ? { situation: undefined } : {}) }))
            rememberAnswers({ feeling: e.need, emotion: e.id })
            const trail = emotionTrail()
            go('note', {
              feeling: e.need, emotion: e.id, tone: e.tone,
              emotion_trail: trail, emotions_tapped: new Set(trail).size, first_emotion: trail[0] ?? e.id,
              changed_word: !!trail.length && trail[trail.length - 1] !== trail[0],
            })
          }}
        />
      )
      break
    case 'note':
      screen = (
        <NoteScreen
          need={answers.need} emotion={answers.emotion} age={answers.age} stages={answers.stages}
          initial={answers.note} initialSource={answers.noteSource}
          situation={answers.situation?.id} preset={presetChip}
          onSituation={(id, label, tap) => {
            setAnswers((a) => ({ ...a, situation: id ? { id, label: label ?? '' } : undefined }))
            if (tap) trackEvent(EVENTS.OptionSelected, { page: 'Start', question: 'situation', option: id ?? tap.was ?? 'none', selected: !!id, position: tap.position })
          }}
          onDone={(note, source, shown) => {
            const begin = () => {
              const said = { note: note || undefined, noteSource: note ? source : undefined }
              setAnswers((a) => ({ ...a, ...said }))
              answersRef.current = { ...answersRef.current, ...said }
              const ai = aiConsent() === true
              rememberAnswers({ note_given: !!note, note_source: note ? source : 'skipped' })
              findVerse()
              // Never the words themselves: that there was a note, how long, spoken or typed, and whether it stayed here.
              go('finding', {
                has_note: !!note, note_source: note ? source : 'skipped', note_chars: note.length,
                note_length: note.length === 0 ? 'none' : note.length < 60 ? 'short' : note.length < 160 ? 'medium' : 'long',
                ai_consent: ai ? 'allowed' : 'declined', note_withheld: !!note && !ai,
                situations_shown: shown, situation: answersRef.current.situation?.id ?? (shown.length ? 'none' : undefined),
              })
            }
            // First their yes to the AI reading their words. "Not now" still gets a plan, from their taps alone.
            if (aiConsent() === null) setAsking(() => begin)
            else begin()
          }}
        />
      )
      break
    case 'signin':
      screen = <SignInScreen beat={beatLine(day2?.beat ?? 'diagnose')} line={day2?.line ?? null} busy={busy} error={error} onSignIn={() => signIn('plan')} />
      break
    case 'finding':
      screen = pipe ? (
        <FindingScreen
          chips={chips} emotion={answers.emotion} feelingWord={word?.label.toLowerCase()} situation={answers.situation?.id} stages={answers.stages}
          hasNote={!!answers.note && aiConsent() === true}
          pipe={pipe} retry={() => findVerse(true)}
          onDone={(p) => go('week', p)}
        />
      ) : null
      break
    case 'week':
      screen = (
        <WeekScreen
          preview={results.preview ?? null} outline={results.outline ?? null} hook={results.hook ?? null}
          emotion={answers.emotion} situation={answers.situation?.id}
          failed={weekFailed && !results.preview} onRetry={() => void loadWeek()}
          onDone={(p) => { verseAt.current = Date.now(); go('verse', { days: results.preview?.length ?? 0, scrolled_by_hand: p.byHand }) }}
        />
      )
      break
    case 'verse':
      screen = (
        <VerseScreen
          hook={results.hook ?? null} preview={results.preview ?? null}
          emotion={answers.emotion} situation={answers.situation} stages={answers.stages} need={answers.need} note={answers.note}
          seen={seenAtOpen} answer={results.answer}
          listen={results.day1 ? listenTo : null}
          nextLabel={signedIn ? 'Open my week' : 'Email me my week'}
          skipLabel={signedIn ? 'Skip to my week' : 'Skip to my week by email'}
          onRevealed={() => {
            keep({ seen: true })
            trackEvent(EVENTS.VerseRevealed, { page: 'Start', day: 1, item_id: results.hook?.id ?? null, sec_to_reveal: Math.round((Date.now() - verseAt.current) / 1000) })
          }}
          onAnswer={(a) => {
            keep({ answer: a })
            trackEvent(EVENTS.PlanDayFeedback, { page: 'Start', day: 1, feedback: a.answer === 'yes' ? 'helped' : 'not_for_me', reason: a.reason ?? null, item_id: results.hook?.id ?? null, source: 'onboarding_recognition' })
          }}
          onDone={(p) => {
            const props = { listened: p.listened, recognition: resultsRef.current.answer?.reason ?? resultsRef.current.answer?.answer ?? 'none' }
            if (signedIn) { trackEvent(EVENTS.OnboardingStepCompleted, { page: 'Start', step: 'verse', next: 'library', ...props }); afterSignIn() } else go('signin', props)
          }}
        />
      )
      break
    case 'library':
      screen = plans?.length ? (
        <LibraryScreen
          plans={plans}
          onUnlock={(p) => trackEvent(EVENTS.LibraryUnlocked, { page: 'Start', via: p.via, sec_to_unlock: p.sec, tally_done: p.tallyDone, plans: plans.length, first_plans: plans.slice(0, 3).map((x) => x.slug) })}
          onDone={() => go('welcome')}
        />
      ) : null
      break
    case 'welcome':
      screen = (
        <WelcomeScreen
          name={(user ?? auth.currentUser)?.displayName ?? null}
          weekTitle={weekTitle}
          emailedTo={results.emailedTo ?? null}
          daily={!!results.daily}
          ready={!!results.paid}
          busy={busy}
          error={error}
          onOpen={() =>
            results.planToken
              ? window.location.assign(`/plan?t=${results.planToken}&d=1&w=1&src=start`)
              : results.paid ? go('plan') : openWeek()
          }
        />
      )
      break
    case 'plan':
      screen = (
        <PlanScreen
          days={results.days ?? null}
          preview={results.preview ?? null}
          hook={results.hook ? { sanskrit: results.hook.sanskrit, line: results.hook.line ?? '', ref: results.hook.ref } : null}
          weekTitle={weekTitle}
          open={!!results.paid}
          loading={busy}
          error={error}
          emailedTo={results.emailedTo ?? null}
          planToken={results.planToken ?? null}
          daily={!!results.daily}
          onRetry={() => (signedIn ? openWeek() : go('signin'))}
        />
      )
      break
  }

  const safety = results.safety
  return (
    <div className="ob" style={vars as React.CSSProperties}>
      <div className="ob-glow" aria-hidden="true" />
      <div
        className="ob-phone"
        onScrollCapture={(e) => {
          const t = e.target as HTMLElement
          if (t.classList?.contains('ob-scroll')) setLogoShift(Math.min(140, t.scrollTop))
        }}
      >
        <div ref={logo} className={`ob-logo${logoUp && !(OWN_TOP.includes(step) && word) ? ' is-up' : ''}`} style={logoShift ? { transform: `translateY(${-logoShift}px)`, opacity: Math.max(0, 1 - logoShift / 80) } : undefined} aria-hidden="true">
          <span className="ob-logo-halo" />
          <img src={LOGO_2X} alt="" width={48} height={48} />
        </div>
        {back && step !== 'plan' && <BackButton onClick={() => go(back, { back: true })} />}
        <main key={step} className={`ob-screen ob-s-${step}${leaving ? ' is-leaving' : ''}`} aria-live="polite">
          {screen}
        </main>
      </div>
      {asking && (
        <ConsentSheet
          onAnswer={(ok) => {
            setAiConsent(ok)
            trackEvent(EVENTS.AiConsentAnswered, { page: 'Start', result: ok ? 'allowed' : 'declined' })
            rememberAnswers({ ai_consent: ok ? 'allowed' : 'declined' })
            const next = asking
            setAsking(null)
            next()
          }}
          onClose={() => { trackEvent(EVENTS.AiConsentAnswered, { page: 'Start', result: 'dismissed' }); setAsking(null) }}
        />
      )}
      {safetyOpen && safety?.message && (
        <div className="ob-sheet-veil" onClick={() => setSafetyOpen(false)}>
          <div className="ob-sheet" role="alertdialog" aria-modal="true" aria-label="Support" onClick={(e) => e.stopPropagation()}>
            <h2 className="ob-sheet-title">{safety.kind === 'harm_from_others' ? 'You deserve to be safe' : "You don't have to carry this alone"}</h2>
            <p className="ob-sheet-body">{safety.message}</p>
            <ul className="ob-sheet-lines">
              {(safety.lines ?? []).map((l) => <li key={l.name}><b>{l.region}:</b> {l.name}, {l.contact}</li>)}
            </ul>
            <button type="button" className="ob-cta" onClick={() => setSafetyOpen(false)}>
              <span className="ob-cta-live" aria-hidden="true" />
              <span className="ob-cta-label">OK</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
