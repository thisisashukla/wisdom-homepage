// Copied from the Wisdom app (wisdom/app/constants/arcCopy.ts, 3.0.2). Keep in sync.
// What each day of a week is for, in plain words, from its beat. One place for the week's story, read by the plan
// preview, the Day 1 reveal, the Day 2 reminder and Home, so onboarding and the app always describe the week the same way.
//
// The week moves: a verse that names how they feel (hook), what's underneath it (diagnose), what steadies them,
// one thing to do, and someone in the scriptures who stood where they stand (story). The lines follow each day's own
// beat, so any week shape (stories on Day 3 and Day 7, or Day 7 only) reads right.
//
// Stance comes from the server's reading of all their answers together (never a single chip). Until the server sends
// one, everyone gets the default set, which is written to sit right for heavy and light feelings alike.
export type Beat = "hook" | "diagnose" | "steady" | "act" | "story";

export type Stance = "struggle" | "wronged" | "aspiration" | "light" | "curious";

type ArcSet = { hook: string; diagnose: string; steady: string; act: string; story: string; storyLast: string; day1Sub: string };

const SETS: Record<Stance, ArcSet> = {
  struggle: {
    hook: "A verse that knows this feeling",
    diagnose: "What's underneath it",
    steady: "What steadies you",
    act: "One thing to do",
    story: "Someone who stood where you stand",
    storyLast: "How they found their way through",
    day1Sub: "First, a verse that knows how this feels.",
  },
  wronged: {
    hook: "A verse that sees what you carry",
    diagnose: "What's really going on",
    steady: "What keeps you steady",
    act: "Where to stand firm",
    story: "Someone who faced it too",
    storyLast: "How they held their ground",
    day1Sub: "First, a verse that sees what you carry.",
  },
  aspiration: {
    hook: "A verse for where you're headed",
    diagnose: "What it asks of you",
    steady: "What keeps you steady",
    act: "One thing to do",
    story: "Someone who rose like this",
    storyLast: "How they carried it through",
    day1Sub: "First, a verse for where you're headed.",
  },
  light: {
    hook: "A verse for this moment",
    diagnose: "What it rests on",
    steady: "How to keep it",
    act: "How to share it",
    story: "Someone who lived it",
    storyLast: "How they kept it",
    day1Sub: "First, a verse for this moment.",
  },
  curious: {
    hook: "Where the Gita begins",
    diagnose: "What it's really asking",
    steady: "What it steadies in you",
    act: "One thing to try",
    story: "Someone who lived it",
    storyLast: "How the story ends",
    day1Sub: "First, where the Gita begins.",
  },
};

const STANCES = Object.keys(SETS) as Stance[];

/** The stance the server read, if it sent one; else the default. */
export function stanceOf(read?: unknown): Stance {
  const s = typeof read === "string" ? read : "";
  const k = s.toLowerCase().replace(/[^a-z]/g, "");
  if (k === "seeking") return "curious";
  return (STANCES as string[]).includes(k) ? (k as Stance) : "struggle";
}

/** What a day is for, from its beat. `lastStory`: the story that closes the week. */
export function beatLine(beat: Beat | string, stance: Stance = "struggle", lastStory = false): string {
  const set = SETS[stance];
  if (beat === "story") return lastStory ? set.storyLast : set.story;
  return set[beat as Exclude<Beat, "story">] ?? "";
}

/** Under the Day 1 headline (the "Day 1" pill under it already says which day). Arjuna's own words say where the
 *  Gita, and the week, begins; any other verse is named as the first step. */
export function day1Sub(speaker?: string | null, stance: Stance = "struggle"): string {
  if (speaker && /arjun/i.test(speaker)) return "Arjuna said this to Krishna, on the battlefield.";
  return SETS[stance].day1Sub;
}

// The plan preview: what the week does, said once at the top and once over the button.
export const PLAN_SUB = "It starts with how you feel. Each morning takes you a step further.";
export const PLAN_OVER_CTA = "Today's verse puts words to what you feel. The way through unfolds over the week.";
export const PLAN_THEN = { when: "Then", line: "How is it now? Keep going with it, or start on what's next." };

// Day 1's question is recognition: did it see them? "Not quite" says why.
export const RECOGNITION = { ask: "Does this sound like you?", yes: "Yes, that's it", no: "Not quite" };
export type NotQuiteReason = "not_how_i_feel" | "too_heavy" | "wanted_answer" | "too_religious";
export const NOT_QUITE: { id: NotQuiteReason; label: string }[] = [
  { id: "not_how_i_feel", label: "Not how I feel" },
  { id: "too_heavy",      label: "Too heavy for today" },
  { id: "wanted_answer",  label: "I was hoping for an answer" },
  { id: "too_religious",  label: "Too religious for me" },
];

/** The day a story closes the week on (Day 7): every other story day is someone who stood where they stand. */
export const lastStoryDay = (days: { day: number; beat: string }[]): number =>
  days.reduce((n, d) => (d.beat === "story" && d.day > n ? d.day : n), 0);
