import mixpanel from 'mixpanel-browser'
import { EVENTS, isEventName, type EventName } from './analytics/events'
import { startVisit, touchVisit, visitProps } from './analytics/visit'
import { localeForPath } from './locale'

export { EVENTS, type EventName } from './analytics/events'

const TOKEN = 'a60badf328213345375f39f3eece4cc4'
let initialised = false

/**
 * The one place that decides whether an event is a dev event. Dev: any non-production
 * build, localhost / LAN hosts, Vercel preview deployments, or NEXT_PUBLIC_MIXPANEL_ENV=dev.
 * Dev events are sent with a "dev_" prefix so they never mix with production numbers.
 */
export function isDevTraffic(): boolean {
  if (typeof window === 'undefined') return false
  if (process.env.NEXT_PUBLIC_MIXPANEL_ENV === 'dev') return true
  if (process.env.NODE_ENV !== 'production') return true
  const h = window.location.hostname
  return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.local') || /^192\.168\./.test(h) || h.endsWith('.vercel.app')
}

/** The name actually sent to Mixpanel for a registry event ("dev_" prefixed for dev traffic). */
export function wireEventName(event: EventName): string {
  return isDevTraffic() ? `dev_${event}` : event
}

/**
 * Funnel a path belongs to, so every event (Page Viewed, Scroll Depth, Link Clicked,
 * Section Viewed, ...) can be segmented without each component passing it.
 * Returns null for pages outside any funnel (about, legal).
 */
const FUNNEL_PREFIXES: [RegExp, string][] = [
  [/^\/(hi\/)?ramayana(\/|$)/, 'ramayana'],
  [/^\/(hi\/)?hanuman-chalisa(\/|$)/, 'hanuman-chalisa'],
  [/^\/hanuman-jayanti-\d{4}(\/|$)/, 'hanuman-chalisa'],
  [/^\/(hi\/)?mahabharata(\/|$)/, 'mahabharata'],
  [/^\/games(\/|$)/, 'games'],
  [/^\/(hi\/)?upanishads?(\/|$)/, 'upanishads'],
  [/^\/(hi\/)?ashtavakra-gita/, 'other-gitas'],
  [/^\/gitas(\/|$)/, 'other-gitas'],
  [/^\/(hi\/)?(vivekananda-quotes|kabir-dohe-in-english|kabir-ke-dohe|chanakya-niti)(\/|$)/, 'sayings'],
  [/^\/(hi\/)?ram-shalaka(\/|$)/, 'ram-shalaka'],
  [/^\/(hi\/)?rudrashtakam(\/|$)/, 'rudrashtakam'],
  // Original Gita funnels
  [/^\/(hi\/)?reading-plans(\/|$)/, 'reading-plans'],
  [/^\/(hi\/)?gita-for(\/|$)/, 'gita-for'],
  [/^\/(gita-jayanti|read-gita-in-18-days|most-searched-gita-verses-\d{4})(\/|$)/, 'gita-seasonal'],
  [/^\/(best-apps|best-bhagavad-gita-apps|best-hindu-prayer-apps|best-hanuman-chalisa-apps|bhagavad-gita-widget-iphone)(\/|$)/, 'app-compare'],
  // The 12 key ideas (learning path) report on their own; read mode stays in gita-reader.
  [/^\/(gita\/key-ideas|hi\/gita\/mool-shabd)(\/|$)/, 'learning-path'],
  [/^\/(hi\/)?gita(\/|$)/, 'gita-reader'],
  [/^\/(hi\/)?search(\/|$)/, 'search'],
  [/^\/(hi\/)?blogs(\/|$)/, 'blog'],
  [/^\/start(\/|$)/, 'start'],
  [/^\/app(\/|$)/, 'app-page'],
  [/^\/dhyaan(\/|$)/, 'dhyaan'],
  [/^\/(hi)?$/, 'home'],
]

export function funnelForPath(path: string | undefined | null): string | null {
  if (typeof window !== 'undefined' && window.location.hostname.startsWith('dhyaan.')) return 'dhyaan'
  if (!path) return null
  for (const [re, name] of FUNNEL_PREFIXES) if (re.test(path)) return name
  return null
}

/** Current page name, set by <PageTracker> (BlogTracker) so components never pass `page` around. */
let currentPage: string | null = null
export function setPageContext(page: string | null) {
  currentPage = page
}

/** Adds page, funnel, locale and path from the current page unless the caller set them. */
function withContext(props?: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...(props ?? {}) }
  if (typeof window === 'undefined') return out
  const path = window.location.pathname
  if ((out.page === undefined || out.page === null) && currentPage) out.page = currentPage
  if (out.funnel === undefined || out.funnel === null) {
    const f = funnelForPath(path)
    if (f) out.funnel = f
  }
  if (out.path === undefined) out.path = path
  if (out.locale === undefined) out.locale = localeForPath(path)
  return out
}

const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|inspectiontool|bingpreview|facebookexternalhit|prerender|phantom|puppeteer|playwright/i

/**
 * Why this browser looks automated, or 'none'. Sent as the `bot_signal` super property on every
 * event so reports can keep `bot_signal = none`. Nothing is dropped here: the tag is the filter.
 */
export function botSignal(): string {
  if (typeof window === 'undefined') return 'none'
  const nav = window.navigator
  if (nav.webdriver) return 'webdriver'
  if (BOT_UA.test(nav.userAgent || '')) return 'user_agent'
  if (!nav.languages || nav.languages.length === 0) return 'no_languages'
  if (!window.screen || window.screen.width === 0 || window.screen.height === 0) return 'no_screen'
  return 'none'
}

export function initMixpanel() {
  if (initialised || typeof window === 'undefined') return
  startVisit(TOKEN, funnelForPath) // before init: reads whether Mixpanel has been here before
  mixpanel.init(TOKEN, {
    track_pageview: false,
    persistence: 'localStorage',
    ignore_dnt: true,
  })
  initialised = true
  try {
    mixpanel.register({ bot_signal: botSignal(), ...visitProps() })
  } catch {
    // not ready
  }
}

function send(event: EventName, props: Record<string, unknown> | undefined, beacon: boolean) {
  if (typeof window === 'undefined') return
  initMixpanel()
  try {
    if (touchVisit()) mixpanel.register(visitProps())
    mixpanel.track(wireEventName(event), withContext(props), beacon ? { transport: 'sendBeacon', send_immediately: true } : undefined)
  } catch {
    // noop
  }
}

/** Send a registry event. Page, funnel, locale and path are added automatically. */
export function trackEvent(event: EventName, props?: Record<string, unknown>) {
  send(event, props, false)
}

/** Same as trackEvent, sent with sendBeacon so it survives the page being closed (taps that navigate away). */
export function trackEventBeacon(event: EventName, props?: Record<string, unknown>) {
  send(event, props, true)
}

/** Short aliases. */
export const track = trackEvent
export const trackBeacon = trackEventBeacon

/**
 * For event names that arrive as strings at runtime (data-mp-event attributes).
 * Unknown names are dropped, with a console warning in dev, so the registry stays the only source.
 */
export function trackDynamic(name: string, props?: Record<string, unknown>, beacon = false) {
  if (!isEventName(name)) {
    if (isDevTraffic()) console.warn(`[mixpanel] "${name}" is not in lib/analytics/events.ts; not sent`)
    return
  }
  send(name, props, beacon)
}

export function trackPageViewed(page: string, path?: string) {
  setPageContext(page)
  trackEvent(EVENTS.PageViewed, { page, path: path ?? (typeof window !== 'undefined' ? window.location.pathname : undefined) })
}

const APP_STORE_HOST = 'apps.apple.com'

export function trackLinkClick(page: string | null, location: string, href: string, extra?: Record<string, unknown>) {
  const isAppStore = href.includes(APP_STORE_HOST)
  // sendBeacon survives same-tab navigation; track() over XHR can be cancelled.
  send(isAppStore ? EVENTS.AppStoreButtonClicked : EVENTS.LinkClicked, { ...(page ? { page } : {}), location, href, is_app_store: isAppStore, ...extra }, true)
}

/** The lib/videos fields a video event carries. */
export type TrackedVideo = { key: string; id: string; title: string; lang: string; duration: string }

/**
 * Every video tap on the site goes through here, and only components/site/VideoFigure calls it.
 *   played: the video started on the page (trigger 'thumbnail', or 'list' from a VideoShelf row)
 *   opened: the reader left for YouTube (trigger 'youtube_link'); sent as a beacon
 * Props: item_id (YouTube id), item_type 'video', video_key, video_title, video_lang,
 * video_duration (ISO 8601), location, trigger, position (1-based row in a shelf).
 */
export function trackVideo(
  action: 'played' | 'opened',
  video: TrackedVideo,
  props: { location: string; trigger: 'thumbnail' | 'list' | 'youtube_link'; position?: number },
) {
  send(
    action === 'played' ? EVENTS.VideoPlayed : EVENTS.VideoOpened,
    {
      item_id: video.id,
      item_type: 'video',
      video_key: video.key,
      video_title: video.title,
      video_lang: video.lang,
      video_duration: video.duration,
      ...props,
    },
    action === 'opened',
  )
}

/** @deprecated Use trackLinkClick which auto-detects App Store vs internal links. */
export function trackAppStoreClick(page: string, location: string, href: string) {
  trackLinkClick(page, location, href)
}

/** Super properties: sent with every later event from this browser (mixpanel.register), through the one entry point. */
export function registerSuper(props: Record<string, unknown>) {
  if (typeof window === 'undefined') return
  initMixpanel()
  try {
    mixpanel.register(props)
  } catch {
    // not ready
  }
}

/** Mixpanel's id for this visitor right now (anonymous device id, or the uid once identified). */
export function distinctId(): string | null {
  if (typeof window === 'undefined') return null
  initMixpanel()
  try {
    return String(mixpanel.get_distinct_id() ?? '') || null
  } catch {
    return null
  }
}

/** Profile properties on the identified person (people.increment / set_once / set), through the one Mixpanel entry point. */
export function updateProfile(p: { increment?: Record<string, number>; setOnce?: Record<string, unknown>; set?: Record<string, unknown> }) {
  if (typeof window === 'undefined') return
  initMixpanel()
  try {
    if (p.increment) mixpanel.people.increment(p.increment)
    if (p.setOnce) mixpanel.people.set_once(p.setOnce)
    if (p.set) mixpanel.people.set(p.set)
  } catch {
    // not ready
  }
}

export { mixpanel }
