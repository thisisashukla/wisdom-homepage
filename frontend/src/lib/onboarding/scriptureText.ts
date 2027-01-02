// The text a verse comes from, for a pill: by its family, else from its reference ("Bhagavad Gītā 2.47" → "Bhagavad Gītā").
// Copied from the Wisdom app (wisdom/app/constants/scriptureText.ts, 3.0.2). Keep in sync.
const TEXT_OF: Record<string, string> = {
  bg: 'Bhagavad Gītā', mbh: 'Mahābhārata', rcm: 'Rāmcharitmānas', up: 'Upaniṣads', vr: 'Vālmīki Rāmāyaṇa',
  yv: 'Yoga Vāsiṣṭha', bh: "Bhartṛhari's verses", sur: 'Sūrdās',
}

export const textOf = (v?: { family?: string | null; ref?: string; ref_iast?: string | null } | null): string | null => {
  if (!v) return null
  if (v.family && TEXT_OF[v.family]) return TEXT_OF[v.family]
  const r = (v.ref_iast || v.ref || '').replace(/[\s\d.,:;–-]+$/, '').trim()
  return r ? r.split(',')[0].trim() : null
}
