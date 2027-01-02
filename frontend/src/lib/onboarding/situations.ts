// The note screen's situations. Short labels and one-line versions copied from the Wisdom app
// (wisdom/app/constants/situationShort.ts, situationArt.ts, 3.0.2). Keep in sync. The situations themselves come
// from POST /api/v2/chips for the feeling, stages and age; an id with no entry here shows its full sentence and the
// fallback medallion, so a new one on the backend never breaks the screen.
export type Chip = { id: string; label: string }

const SHORT: Record<string, string> = {
  anger_outburst: "Lost my temper",
  anxiety_general: "Anxious all the time",
  betrayal: "Betrayed",
  big_decision: "A big decision",
  boundaries_family: "Family boundaries",
  breakup: "Heartbroken",
  burnout: "Burned out",
  career_switch: "Changing careers",
  change_life: "Everything's changing",
  comparison: "Comparing myself",
  craving: "Cravings",
  credit_taken: "Credit taken from me",
  criticism: "Stung by criticism",
  diaspora_identity: "Not at home anywhere",
  discipline: "Can't stay consistent",
  doubt_faith: "Doubting",
  empty_nest: "Kids have left home",
  envy: "Jealous of someone",
  failure_project: "My venture failed",
  fear_death: "Afraid of death",
  fear_failure: "Afraid of failing",
  forgive: "Can't forgive",
  gratitude: "More grateful",
  greed_more: "Always want more",
  grief_general: "Grieving someone",
  grief_parent: "Lost a parent",
  guilt: "Feeling guilty",
  hard_conversation: "Bad news to give",
  homesick: "Homesick",
  illness_family: "Someone I love is ill",
  imposter: "Feel like a fraud",
  inlaws: "In-law tension",
  interfaith: "Faith differences",
  layoff: "Lost my job",
  loneliness: "Lonely",
  marriage_conflict: "We keep fighting",
  marriage_distance: "Drifting apart",
  midlife: "Is this it?",
  money_stress: "Money stress",
  moral_dilemma: "Right thing, high cost",
  morning_calm: "A calm morning",
  new_parent: "New parent",
  no_meaning: "Nothing feels meaningful",
  not_promoted: "Passed over at work",
  outcome_anxiety: "How it will turn out",
  overthinking: "Overthinking",
  parent_conflict: "Fights with my parents",
  parents_aging: "Parents getting older",
  parents_expectations: "Parents' expectations",
  people_pleasing: "Can't say no",
  phone_addiction: "Hooked on my phone",
  present_parent: "Not present with my kids",
  procrastination: "Procrastinating",
  purpose_search: "Finding my purpose",
  quit_or_stay: "Quit or stay",
  raising_kids_values: "Passing on our values",
  reconnect_faith: "Back to my roots",
  resentment: "Can't let it go",
  restless_mind: "Can't focus",
  retirement: "Retired and adrift",
  self_worth: "Don't feel worthy",
  shame: "Ashamed of myself",
  sibling_rift: "Fell out with a sibling",
  side_project: "Keep going or stop?",
  sleep_mind: "Can't sleep",
  success_pride: "Success going to my head",
  teen_conflict: "My teen won't listen",
  toxic_boss: "A difficult boss",
  uncertainty: "Not knowing what's next",
}
export const situationShort = (id: string, label = ''): string => SHORT[id] ?? label

const SITUATION_LINE: Record<string, string> = {
  side_project:        "Is it discipline or just stubbornness?",
  present_parent:      "I'm home but not present with my kids",
  raising_kids_values: "Passing on our values to my kids abroad",
  no_meaning:          "Life is fine, but nothing feels meaningful",
  uncertainty:         "I can't handle not knowing what's next",
  outcome_anxiety:     "I'm anxious about how it will turn out",
  change_life:         "Everything in my life is changing",
};
/** The full thought, kept to one line. */
export const situationLine = (id: string, label: string): string => SITUATION_LINE[id] ?? label

const ART = '/assets/onboarding/situations'
export const situationArt = (id: string): string => `${ART}/${SHORT[id] ? id : 'fallback'}.webp`

/**
 * Arriving from a page about one problem (/start?s=boss): the feeling word and the situation it most likely is, both
 * only preselected. `label` is the backend's own sentence for the id, so the tile can show even when the situations
 * offered for their feeling don't include it.
 */
export const SITUATION_PRESET: Record<string, { emotion: string; chip: Chip }> = {
  overthinking: { emotion: 'overthinking', chip: { id: 'overthinking', label: "I can't stop overthinking" } },
  anxious: { emotion: 'anxious', chip: { id: 'anxiety_general', label: 'I feel anxious most of the time' } },
  cant_sleep: { emotion: 'restless', chip: { id: 'sleep_mind', label: "I can't sleep, my mind is racing" } },
  didnt_work_out: { emotion: 'anxious', chip: { id: 'fear_failure', label: "I'm afraid of failing" } },
  might_lose_job: { emotion: 'anxious', chip: { id: 'uncertainty', label: "I can't handle not knowing what comes next" } },
  boss: { emotion: 'angry', chip: { id: 'toxic_boss', label: 'My boss makes my work life miserable' } },
  in_laws: { emotion: 'hurt', chip: { id: 'inlaws', label: 'Tension with my in-laws' } },
  partner: { emotion: 'hurt', chip: { id: 'marriage_conflict', label: 'My partner and I keep fighting' } },
  far_from_home: { emotion: 'lonely', chip: { id: 'homesick', label: "I'm homesick" } },
  someone_lost: { emotion: 'empty', chip: { id: 'grief_general', label: "I'm grieving someone I loved" } },
  guilt: { emotion: 'guilty', chip: { id: 'guilt', label: 'I feel guilty about something I did' } },
  fraud: { emotion: 'uneasy', chip: { id: 'imposter', label: 'I feel like an imposter' } },
  everyone_ahead: { emotion: 'stuck', chip: { id: 'comparison', label: 'I keep comparing myself to others' } },
  money_tight: { emotion: 'anxious', chip: { id: 'money_stress', label: "I'm stressed about money" } },
  midlife: { emotion: 'lost', chip: { id: 'midlife', label: 'Midlife and wondering if this is it' } },
  decision: { emotion: 'stuck', chip: { id: 'big_decision', label: 'I have to make a big decision' } },
  cant_say_no: { emotion: 'uneasy', chip: { id: 'people_pleasing', label: "I can't say no to people" } },
}
