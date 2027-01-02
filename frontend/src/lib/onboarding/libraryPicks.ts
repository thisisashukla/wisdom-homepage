// The reading plans in the order one person should meet them: nearest to the feeling they chose first, never the plan
// their own week is on. Copied from the Wisdom app (wisdom/app/services/LibraryPicks.ts, 3.0.2). Keep in sync.
export type LibraryPlan = { slug: string; title: string; image: string | null }

const FOR_FEELING: Record<string, string[]> = {
  anxious: ['overthinking', 'stress', 'fear-of-failure'],
  overthinking: ['overthinking', 'stress', 'decision-making'],
  restless: ['overthinking', 'stress', 'joy'],
  stuck: ['decision-making', 'losing-hope', 'fear-of-failure'],
  guilty: ['guilt', 'comparison', 'new-beginnings'],
  hurt: ['anger', 'grief', 'loneliness'],
  angry: ['anger', 'stress', 'guilt'],
  uneasy: ['decision-making', 'overthinking', 'comparison'],
  lonely: ['loneliness', 'devotion', 'grief'],
  lost: ['decision-making', 'losing-hope'],
  empty: ['joy', 'devotion', 'losing-hope'],
  hopeful: ['new-beginnings', 'fear-of-failure', 'success'],
  determined: ['fear-of-failure', 'success', 'stress'],
  inspired: ['new-beginnings', 'success'],
  proud: ['success', 'gratitude', 'comparison'],
  happy: ['joy', 'gratitude', 'success'],
  relieved: ['gratitude', 'joy', 'new-beginnings'],
  grateful: ['gratitude', 'devotion', 'joy'],
  peaceful: ['joy', 'devotion'],
  devoted: ['devotion', 'gratitude'],
  curious: ['devotion'],
}

export function plansFor(all: LibraryPlan[], emotion: string | undefined, mine: string | undefined): LibraryPlan[] {
  const open = all.filter((p) => p.slug !== mine)
  const want = FOR_FEELING[emotion ?? ''] ?? []
  const rank = (p: LibraryPlan) => { const i = want.indexOf(p.slug); return i < 0 ? want.length + open.indexOf(p) : i }
  return [...open].sort((a, b) => rank(a) - rank(b))
}
