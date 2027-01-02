// Copied from the Wisdom app (wisdom/app/services/ListenScript.ts, 3.0.2), the narration half. Keep in sync.
// When each word of a narration is said. The voice (Sarvam Bulbul) gives no timestamps, so the
// time is shared out over the words by how long they take to say: letters, plus a breath at a
// comma, a longer one at a full stop, and a pause between the parts of the script. Scaled to the
// audio's real duration once the player knows it, this lands within a word or two of the voice,
// which is all a fade needs.
//
//   blocks   the script's parts in spoken order (v2: their life · the moment · the verse, recited in
//            Sanskrit then in plain words · what it means · for you · to leave with), each with its
//            words; the sheet fades the words in as they are reached. The recited Sanskrit is folded
//            into the verse's block: it takes its time there and the card shows the Devanagari.
//   lines    the same words cut into short lines (a clause, at most ~10 words); the Live Activity
//            shows them one at a time
import { devaSegments } from "./devaLines";

export type NarrationSegment = {
  kind: "open" | "scene" | "sanskrit" | "line" | "unpack" | "for_you" | "close" | "intro" | "meaning" | "title" | "summary" | "body";
  text: string;
};

export type BlockKind = NarrationSegment["kind"] | "sanskrit";
export type TWord = { text: string; start: number };
export type TBlock = { kind: BlockKind; label: string | null; start: number; end: number; words: TWord[] };
export type TLine = { text: string; start: number; kind: BlockKind };
export type Timed = { blocks: TBlock[]; lines: TLine[]; total: number };

const LEAD = 0.3;            // seconds of near-silence before the voice starts
const TAIL = 0.5;            // and after it ends
const CHARS_PER_SEC = 14.5;  // Bulbul at pace 1.0, for the estimate before the duration is known
const LABELS: [RegExp, string][] = [
  [/^What it means\.\s*/i, "What it means"],
  [/^What it shows\.\s*/i, "What it shows"],
  [/^For you, today\.\s*/i, "For you, today"],
  [/^For you\.\s*/i, "For you"],
];

// v2 parts are labelled by kind, not by a spoken marker
const KIND_LABEL: Partial<Record<BlockKind, string>> = { unpack: "What it means", for_you: "For you, today" };

function weightOf(w: string) {
  let x = 1.2 + w.replace(/[^A-Za-z0-9\u00C0-\u024F\u0900-\u097F]/g, "").length;
  if (/[,;:]$/.test(w)) x += 4;
  else if (/[.?!]$/.test(w)) x += 7;
  else if (/[—–-]$/.test(w)) x += 3;
  return x;
}

type Piece = { kind: BlockKind; label: string | null; tokens: { text: string; weight: number; show: boolean }[] };

function time(pieces: Piece[], duration: number): Timed {
  const totalWeight = pieces.reduce((a, p) => a + p.tokens.reduce((b, t) => b + t.weight, 0), 0) || 1;
  const est = totalWeight / CHARS_PER_SEC;
  const total = duration > 0 ? duration : est + LEAD + TAIL;
  const span = Math.max(0.5, total - LEAD - TAIL);
  let acc = 0;
  const blocks: TBlock[] = [];
  const lines: TLine[] = [];
  for (const p of pieces) {
    const start = LEAD + (acc / totalWeight) * span;
    const words: TWord[] = [];
    let line: TWord[] = [];
    const first = lines.length;
    const flush = () => {
      if (line.length) lines.push({ text: line.map((w) => w.text).join(" "), start: line[0].start, kind: p.kind });
      line = [];
    };
    for (const t of p.tokens) {
      const at = LEAD + (acc / totalWeight) * span;
      acc += t.weight;
      if (!t.show) continue;
      const w = { text: t.text, start: at };
      words.push(w);
      line.push(w);
      // a line is a phrase: a sentence, or a clause once it has some length, never more than 14 words
      const sentenceEnd = /[.?!]$/.test(t.text);
      const clauseEnd = /[;:,]$/.test(t.text);
      // the verse line and the "From the Gita, chapter 2, verse 7" intro stay whole (two lines on the activity)
      if (p.kind === "line" || p.kind === "intro" || p.kind === "title" ? (sentenceEnd && line.length >= 5) || line.length >= 18
        : (sentenceEnd && line.length >= 5) || (clauseEnd && line.length >= 5) || line.length >= 14) flush();
    }
    flush();
    // a short tail ("Arjuna says.") joins the line before it, within the same part
    const last = lines.length - 1;
    if (last > first && lines[last].text.split(" ").length < 4) {
      lines[last - 1] = { ...lines[last - 1], text: `${lines[last - 1].text} ${lines[last].text}` };
      lines.pop();
    }
    blocks.push({ kind: p.kind, label: p.label, start, end: LEAD + (acc / totalWeight) * span, words });
  }
  return { blocks, lines, total };
}

/** The narration, timed over `duration` seconds (an estimate while it is 0). */
export function timeNarration(segs: NarrationSegment[], duration: number): Timed {
  // the recited verse joins the plain-words line after it: hidden words that take their spoken time
  const merged: { seg: NarrationSegment; recited?: string }[] = [];
  for (const seg of segs) {
    const prev = merged[merged.length - 1];
    if (seg.kind === "line" && prev?.seg.kind === "sanskrit") { merged[merged.length - 1] = { seg, recited: prev.seg.text }; continue; }
    merged.push({ seg });
  }
  const recitedAt: (string | undefined)[] = [];
  const pieces: Piece[] = merged.map(({ seg, recited }, i) => {
    recitedAt[i] = recited;
    let text = seg.text.trim();
    let label: string | null = null;
    const tokens: Piece["tokens"] = [];
    for (const [re, name] of LABELS) {
      const m = text.match(re);
      if (m) {
        label = name;
        // the label is spoken, so it takes its time, but it shows as a heading, not as words
        for (const w of m[0].trim().split(/\s+/)) tokens.push({ text: w, weight: weightOf(w), show: false });
        text = text.slice(m[0].length);
        break;
      }
    }
    if (!label && KIND_LABEL[seg.kind]) label = KIND_LABEL[seg.kind]!;
    if (recited) {
      // Devanagari is said slower than English letters suggest (and at a slower pace): weigh it up
      for (const w of recited.split(/\s+/).filter(Boolean)) tokens.push({ text: w, weight: weightOf(w) * 1.6, show: false });
      tokens.push({ text: "", weight: 8, show: false });
      const lead = text.match(/^In plain words:\s*/i);
      if (lead) {
        for (const w of lead[0].trim().split(/\s+/)) tokens.push({ text: w, weight: weightOf(w), show: false });
        text = text.slice(lead[0].length);
      }
    }
    for (const w of text.split(/\s+/).filter(Boolean)) tokens.push({ text: w, weight: weightOf(w), show: true });
    if (i > 0 && tokens.length) tokens[0] = { ...tokens[0], weight: tokens[0].weight + 5 };   // the pause between parts
    return { kind: seg.kind === "sanskrit" ? "line" : seg.kind, label, tokens };
  });
  const t = time(pieces, duration);
  // the Live Activity shows the Sanskrit while it is recited
  t.blocks.forEach((b, i) => {
    const r = recitedAt[i];
    if (!r) return;
    const first = devaSegments(r)[0] ?? r;
    const at = t.lines.findIndex((l) => l.start >= b.start);
    t.lines.splice(at < 0 ? t.lines.length : at, 0, { text: first, start: b.start, kind: "sanskrit" });
  });
  return t;
}

/** Index of the last item that has started by `at` seconds, or -1. */
export function indexAt(items: { start: number }[], at: number): number {
  let lo = 0, hi = items.length - 1, ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid].start <= at) { ans = mid; lo = mid + 1; } else hi = mid - 1;
  }
  return ans;
}
