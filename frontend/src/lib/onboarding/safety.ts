import type { Safety } from './types'

/**
 * Support lines shown from the browser when the server never got to read the note: it can't be reached, or they chose
 * not to let the AI read it. Copied from the Wisdom app (wisdom/app/services/VersePlanApi.ts). Keep in sync.
 */
export const OFFLINE_SAFETY: Safety = {
  kind: 'self_harm',
  message: "If you're thinking about ending your life or harming yourself, please reach out now. You deserve support from a person.",
  lines: [
    { region: 'US', name: '988 Suicide & Crisis Lifeline', contact: 'Call or text 988' },
    { region: 'UK & Ireland', name: 'Samaritans', contact: 'Call 116 123' },
    { region: 'Canada', name: '9-8-8 Suicide Crisis Helpline', contact: 'Call or text 988' },
    { region: 'Australia', name: 'Lifeline', contact: 'Call 13 11 14' },
    { region: 'New Zealand', name: '1737', contact: 'Call or text 1737' },
    { region: 'India', name: 'Tele-MANAS', contact: 'Call 14416' },
  ],
}
const CRISIS_RE = /\b(kill|hurt|harm|cut)\s+my\s*self\b|\bend\s+(it\s+all|my\s+life)\b|\bsuicid|\bself[\s-]?harm|\b(want|wish)\s+(to\s+)?(die|be\s+dead)\b|\bdon'?t\s+want\s+to\s+(be\s+alive|live|wake\s+up)\b|\bno\s+reason\s+to\s+live\b|\bbetter\s+off\s+(dead|without\s+me)\b|\btake\s+my\s+(own\s+)?life\b/i
export const looksLikeCrisis = (note?: string) => !!note && CRISIS_RE.test(note)
