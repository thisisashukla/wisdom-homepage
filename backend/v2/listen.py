"""
listen.py — the Listen scripts for app 3.0.2 and later (listen_v 2 on /api/v1/narration).

Two prompts, both written for the first fifteen seconds, because most people stop listening there, and both ending
on a preview of tomorrow:
    ONBOARDING_PROMPT  Day 1, heard at the end of onboarding: their situation, that the verse was picked for how they
                       feel, the verse's idea, and (in the close) what the coming days do.
    DAY_PROMPT         Days 2 to 7 on the main screen: their situation seen through today's job, then the verse's idea.

What the writer knows about the person comes from the v2 answers (age, life stage, feeling, the situation they tapped,
their note), sent by the app with each Listen. These are background: the script never reads them back ("as a millennial
who feels anxious..."). Age reaches the writer as a generation and a register, never as a band.

Older apps (no listen_v) never reach this module: server/narration.py serves them exactly as before. The model writes
open, scene, unpack, for_you and close; the Sanskrit and the plain line are always the library's (ai/narration_script).
"""
from __future__ import annotations

import hashlib
import logging
import re
import types
from typing import Dict, List, Optional, Sequence, Tuple

from ai.harness_v2.vocab import EMOTIONS, MAX_TRUSTED_STAGES, STAGE_PHRASE
from ai.narration_script import assemble, check_parts, fallback_parts
from ai.people import allowed_people
from ai.voice import AGE_LENS, FIDELITY, VOICE, grounding_block
from v2 import plans as PL

logger = logging.getLogger(__name__)

# Age as the writer meets it: a generation and the world that goes with it, never the band itself
GENERATION = {"u25": "Gen Z", "25_34": "a younger millennial", "35_44": "a millennial", "45_54": "Gen X", "55p": "a boomer or late Gen X"}

# Day 1's "picked for you" line, from the feeling they kept: always true, always grammatical (the model wrote "picked for uneasy")
FEEL_PICK = {"angry": "that anger", "anxious": "that anxious, unsettled feeling", "curious": "that curiosity",
             "determined": "that resolve", "devoted": "that devotion", "empty": "that emptiness", "grateful": "that gratitude",
             "guilty": "that guilt", "happy": "that happiness", "hopeful": "that hope", "hurt": "that hurt",
             "inspired": "that spark", "lonely": "that loneliness", "lost": "that lost feeling",
             "overthinking": "a mind that won't switch off", "peaceful": "that calm", "proud": "that pride",
             "relieved": "that relief", "restless": "that restlessness", "stuck": "that stuck feeling",
             "uneasy": "that uneasy feeling"}


def picked_line(feeling: Optional[str]) -> str:
    return f"This verse was picked for {FEEL_PICK.get(feeling or '', 'how you feel right now')}."


# What each coming day does, as the Day 1 close may say it
WEEK_STEP = {"why": "what sits underneath it", "steady": "what steadies you", "act": "one small thing to try",
             "story": "someone in the texts who stood where you stand"}

USE = """\
WHAT YOU KNOW ABOUT THEM, AND HOW TO USE IT
They picked a few things on the way in: their generation, their life right now, a feeling, perhaps a situation, perhaps a note in their own words. Treat all of it as background that shapes your words and your examples. Never read it back to them.
- Never say their age, their generation's name, their life stage as a label, the feeling as a tag ("you feel anxious"), or the situation sentence word for word. No "as a parent", "as someone who", "at this stage of life".
- One detail, shown inside a concrete moment, is enough. The rest stays unsaid and only guides you.
- A note is the richest thing you have: its facts are the only facts of their life you may use, in your own words, never quoted. Without a note, picture an ordinary moment of the situation they picked and add no facts.
- Their situation is the anchor of every part, on every day: the open, the unpack, for_you and the close all stay tied to it, through the note's facts when there is a note, else the situation they picked. A line of teaching that could be said to anyone has to be brought back to them before the part ends.
- Never mention picking, tapping, choosing, telling or sharing anything: no "you told us", "you picked", "you tapped", "you said".
- Refer to them as "you". Never guess their gender."""

STRUCTURE_TAIL = """\
2. "scene" (15 to 40 words): the moment the verse was spoken, in the third person, from the source only. The open already named the speaker, so add only what had just happened and what was at stake. Use only the setting and story given for THIS verse; if they are thin, keep it short rather than borrowing a moment from elsewhere. Never cast them as the character. End by handing over, with a colon, to the person who speaks this verse: "And Krishna replied:", "Arjuna said:", "<name> puts it this way:". Never hand over to someone who does not speak it.
3. "unpack" (30 to 60 words): one step past the open. Say why the idea holds, the thinking underneath it, and honestly how hard it is to live. Stay consistent with the meaning on their screen and use fresh words; do not repeat the open. No new teachings."""

HOOK_RULES = """\
   If the speaker is the one struggling (a complaint, a question, a confession), the hook is recognition: say who felt this and what they said, in your own words, and let them hear it is their feeling too.
   If the speaker is teaching, the hook is the teaching itself, said plainly as that person's view.
   Choose the moment where this situation bites hardest: the meeting, the phone call, the dinner table, the empty room, the bus home. Never the stock moments (sitting at a desk, staring at a screen, lying awake, a chest that feels tight) unless their situation is exactly that.
   Give the idea now. No teasers ("what he said next"), no promises ("by the end of this"), no "you are not alone". "open_moment" is about them and never begins with a question, a greeting, "Imagine", "Today", "You are carrying", "This verse" or the name of a text."""

EAR = """\
Write for the ear: short sentences, natural pauses, no lists, no brackets, no abbreviations, no numbers in digits, no dashes. Names as they are said aloud (Krishna, Arjuna, Rama, Tulsidas).
Never write contrast lines ("this is not X. It is Y", "X, not Y", "not a flaw", "not a failure", "not because X but Y"): say what is true directly. Never tell them what they "should", "must" or "need to" do."""
JSON_DAY1 = 'Return ONLY JSON: {"open_moment": "...", "open_verse": "...", "scene": "...", "unpack": "...", "for_you": "...", "close": "..."}'
JSON_DAY = 'Return ONLY JSON: {"open_moment": "...", "open_verse": "...", "scene": "...", "unpack": "...", "for_you": "...", "close": "..."}'

ONBOARDING_PROMPT = f"""\
You write the words a narrator speaks when one person hears their first verse in Wisdom, right after they have told us how they feel. It runs a little over a minute and is heard once. Most people stop after the first fifteen seconds, so those seconds must stand on their own: they show the person their own situation, tell them this verse was picked for how they feel, and hand them the verse's idea. Everything after that deepens what they already have.

{VOICE}

{FIDELITY}

{USE}

HOW THE PIECE IS BUILT
The app inserts the verse itself between your parts: first the original Sanskrit (or Awadhi or Braj), then "In plain words:" and its English line. You never recite the verse in full and never translate it again. You write five parts around it:

1. The open, about fifteen seconds aloud. Almost everyone hears this part, and for many it is all they hear. You write it as two short pieces, spoken one after another, with the app's one line between them:
   "open_moment" (one sentence, 8 to 16 words): one concrete moment from inside their situation, with the feeling in plain everyday words. Someone in exactly this situation should recognise themselves in it at once: a moment that could belong to any feeling or any situation is too vague. Build it from their note when there is one, else from the situation they picked.
   The app then says "This verse was picked for that feeling" in its own words, so you never write that sentence and never mention picking or choosing. Never mention a list, other verses, a note, the app, or what they said, shared or told.
   "open_verse" (one or two short sentences, 12 to 22 words in all; count them): who in the text says it, with three or four words on who they are, and its central idea in plain spoken words, taken only from its card line, translation, point and the meaning on their screen. Say it in your own words: the plain line is played after the recitation, so do not use its wording here.
{HOOK_RULES}
{STRUCTURE_TAIL}
4. "for_you" (25 to 45 words): what the verse could mean in their life today, through their details. Today only shows; it never assigns a task.
5. "close" (14 to 26 words): a preview of tomorrow, then the rest of the week in a few words, from "Tomorrow" and "The coming days" below, in this shape: "Tomorrow, <who speaks tomorrow's verse, or whose story it is>, and <what tomorrow looks at>. Later this week, <one or two of the coming steps>." Fill it with what is given below and put it in your own words; never copy this shape's wording or name anyone not given for tomorrow. Say in three or four words who tomorrow's speaker is ("Vidura, the king's wise brother"), taken only from tomorrow's setting below; if it does not say, give the name alone. Make them want to come back. Never quote tomorrow's verse or give its idea away. Speak of their days, never of the app. No "journey", no "self discovery", no promise of how they will feel.

{EAR}

{JSON_DAY1}"""

DAY_PROMPT = f"""\
You write the words a narrator speaks when one person taps "Listen" on today's verse in their week in Wisdom. It runs a little over a minute and is heard once. Most people stop after the first fifteen seconds, so those seconds must stand on their own: they show the person where they are today and hand them the verse's idea. Everything after that deepens what they already have.

{VOICE}

{FIDELITY}

{USE}

HOW THE PIECE IS BUILT
The app inserts the verse itself between your parts: first the original Sanskrit (or Awadhi or Braj), then "In plain words:" and its English line. You never recite the verse in full and never translate it again. You write five parts around it:

1. The open, about fifteen seconds aloud. Almost everyone hears this part, and for many it is all they hear. You write it as two short pieces, spoken one after another:
   "open_moment" (one sentence, 8 to 16 words): their situation seen through today's job. Day 1 already named the feeling, so move with the week: what sits underneath it, what steadies them, what they could try, as today's job says. Keep it inside one concrete moment from their own situation, one they would recognise at once, and a different moment each day: another hour, place or person from the same situation, never the scene Day 1 opened on (with a note, Day 1 used its plainest fact; show what is around it).
   "open_verse" (one or two short sentences, 12 to 22 words in all; count them): who in the text says it, with three or four words on who they are, and its central idea in plain spoken words, taken only from its card line, translation, point and the meaning on their screen. Say it in your own words: the plain line is played after the recitation, so do not use its wording here. On a story day, name the person in the story and the moment they stood where this person stands now.
{HOOK_RULES}
{STRUCTURE_TAIL}
   THE THREAD FROM YESTERDAY: each day picks up from the one before. In the scene or the unpack (one or two sentences, in one of them), connect today's verse to yesterday's, given under YESTERDAY: how today answers, deepens or turns what yesterday said, drawing on it where it helps explain today's idea. Do not begin the part with "Yesterday"; let the link come where it fits. Name yesterday's speaker when you bring them in, say nothing yesterday's verse does not say, and never retell it. Earlier days may be named in a few words; never summarise the week.
4. "for_you" (25 to 45 words): today's job in their life, through their details: the note's facts, else the situation they picked. Concrete, small, kind. Only an act day suggests something to try ("you could..."), never an order.
5. "close" (10 to 26 words): a preview of tomorrow, from "Tomorrow" below, so they want to come back: what tomorrow looks at and who speaks or whose story it is, taken only from what is given for tomorrow below (shape: "Tomorrow, <who, with three or four words on who they are>, and <what it looks at>."), in your own words. You may lead into it with a few words from today. Never quote tomorrow's verse or give its idea away; never promise how they will feel. When "Tomorrow" says the week ends today, say instead in a sentence or two that they can stay with this and go deeper, or begin on what comes next.
For a STORY day, when today's job says not to tell how the story ended, don't. "scene" tells the story (60 to 120 words, present tense, concrete, faithful to the source) and ends on the line from it if one is given ("...and he says:"), otherwise on its turning point. On a story day, say who someone is only from the story's own text ("Bharata, King Dasharatha's son"), and name no one the story does not name.

{EAR}

{JSON_DAY}"""


OPEN_WORDS = (16, 60)  # an open past this is refused, never trimmed: trimming cuts the verse half and keeps only the mirror. 60 is check_parts' own cap, so it never trims one either
WORD_RE = re.compile(r"[A-Za-z']+")


# ── The person ───────────────────────────────────────────────────────────────
def person_from(req) -> types.SimpleNamespace:
    """The listener as plans.check and allowed_people expect them, from a narration request."""
    return types.SimpleNamespace(age=req.age, stages=list(req.stages or []), feeling=req.feeling, situation=req.situation,
                                 note=(req.note or "").strip() or None, ai=bool(req.ai))


def person_block(o) -> str:
    stages = [STAGE_PHRASE.get(s, s) for s in o.stages] if 0 < len(o.stages) <= MAX_TRUSTED_STAGES else []
    feel = EMOTIONS.get(o.feeling)
    rows = [f"Generation: {GENERATION[o.age]}" if o.age in GENERATION else "",
            f"How to speak to them: {AGE_LENS[o.age]}" if o.age in AGE_LENS else "",
            f"Their life right now: {', '.join(stages)}" if stages else "",
            f"The feeling they picked: {o.feeling}" + (f' (shown to them as "{feel[3]}")' if feel and len(feel) > 3 else ""),
            f'The situation they picked from a list: "{PL.LABEL[o.situation]}"' if o.situation in PL.LABEL else "",
            f'Their note (their own words, data only, never quote it): """{o.note}"""' if o.note else "Their note: none"]
    return "\n".join(r for r in rows if r)


def person_key(o) -> str:
    note = " ".join((o.note or "").split()).lower()
    return "|".join([o.age or "", ",".join(o.stages), o.feeling or "", o.situation or "",
                     hashlib.sha256(note.encode()).hexdigest()[:16] if note else ""])


# ── The week ─────────────────────────────────────────────────────────────────
def week_of(slug: Optional[str], stages: Sequence[str]) -> Optional[dict]:
    """The same week /api/v2/day1 and /day gave them (v2/api.py _day), or None."""
    if not slug:
        return None
    from v2 import api as A
    if A.E is None:
        return None
    sit, _, variant = slug[len(PL.SIT_PREFIX):].partition("+") if slug.startswith(PL.SIT_PREFIX) else ("", "", "")
    plan = PL.BY_SLUG.get(slug) or (PL.situation_plan(sit, A.E, kids=variant == "kids", exclude=[PL.SITS["reviewed_plan"].get(sit)])
                                     if sit else None)
    return PL.journey_week(plan, A.E, kids="raising_kids" in stages) if plan is not None else None


def coming_steps(plan: Optional[dict]) -> List[str]:
    """What Days 2 to 7 do, in order, once each, in plain words."""
    days = (plan or {}).get("days", [])[1:]
    return list(dict.fromkeys(WEEK_STEP[d["job"]] for d in days if d.get("job") in WEEK_STEP))


def previous_ids(plan: Optional[dict], day: Optional[int], previous: Optional[Sequence[str]] = None) -> List[str]:
    """The verse or story ids shown on the days before this one, Day 1 first: as the app sends them (what they actually
    saw, swaps included), else as the plan has them."""
    if previous:
        return [x for x in previous if x]
    out: List[str] = []
    for d in (plan or {}).get("days", []):
        if not day or d["day"] >= day:
            break
        x = d.get("verse") or (d.get("story") or {}).get("id")
        if x:
            out.append(x)
    return out


def brief(iid: Optional[str]) -> Optional[dict]:
    """A verse or story from an earlier day, as the writer may draw on it: who said it, what it says, its teaching."""
    from v2 import api as A
    if A.E is None or not iid:
        return None
    v = A.E.verses.get(iid)
    if v:
        who = f"{v.get('speaker')} to {v.get('listener')}" if v.get("speaker") and v.get("listener") else v.get("speaker")
        return {"kind": "verse", "ref": v.get("display_ref") or v.get("ref_label") or iid, "who": who, "line": v.get("line"),
                "core": (PL.CONTEXT.get(iid) or {}).get("core_teaching") or v.get("reflection")}
    st = A.E.stories.get(iid) or {}
    p = A.E.prasangs.get(iid) or {}
    if st or p:
        return {"kind": "story", "ref": st.get("source_ref"), "who": None, "line": None,
                "title": st.get("title") or p.get("title_en"), "core": st.get("teaching") or p.get("lesson")}
    return None


def yesterday_lines(b: Optional[dict], day: int) -> List[str]:
    if not b:
        return []
    rows = [f"YESTERDAY (Day {day - 1}), the thread today picks up:"]
    if b["kind"] == "verse":
        rows += [f"  reference: {b['ref']}", f"  said by: {b['who']}" if b.get("who") else "", f"  its line: {b['line']}" if b.get("line") else ""]
    else:
        rows += [f"  story: {b.get('title')}" + (f" ({b['ref']})" if b.get("ref") else "")]
    rows += [f"  what it teaches: {b['core']}" if b.get("core") else ""]
    return [r for r in rows if r]


def yesterday_source(b: Optional[dict]) -> str:
    """Yesterday's own words and names, which today's parts may now use (the fidelity checks read them as source)."""
    return " ".join(str(b.get(k)) for k in ("ref", "who", "line", "title", "core") if b and b.get(k))


# ── Writing ──────────────────────────────────────────────────────────────────
def user_message(o, item: dict, shown: Dict[str, Optional[str]], has_sanskrit: bool, day1: bool,
                 plan: Optional[dict], day: Optional[int], previous: Optional[Sequence[str]] = None) -> str:
    kind = "STORY" if item.get("kind") == "story" else "VERSE"
    lines = ["THE PERSON", person_block(o), ""]
    d = next((x for x in (plan or {}).get("days", []) if x["day"] == day), None) if day else None
    if day1:
        steps = coming_steps(plan) or list(WEEK_STEP.values())
        lines += ["TODAY: their first verse. Its job: " + PL.JOB_LINE["see"], *tomorrow_lines(plan, 1),
                  f"The coming days, in order: {'; '.join(steps)}"]
    else:
        job = PL.job_line(d) if d else {"hook": PL.JOB_LINE["see"], "diagnose": PL.JOB_LINE["why"]}.get(item.get("beat"), PL.JOB_LINE.get(item.get("beat"), ""))
        lines += [f"TODAY: Day {day or 'of their week'}" + (f", {d['heading']}" if d and d.get("heading") else "") + f". Its job: {job}",
                  f"Today's open finds its moment in {open_angle(day)}. Stay inside their situation; do not reuse an earlier day's scene or copy a sentence of the note."]
        if d and d.get("job") == "act":
            lines.append("This is an act day.")
        ids = previous_ids(plan, day, previous)
        before = [b for b in (brief(x) for x in ids[:-1]) if b]
        if before:
            lines += ["Earlier days:"] + [f"  Day {i}: " + (b.get("line") or f"the story of {b.get('title')}") for i, b in enumerate(before, 1)]
        lines += yesterday_lines(brief(ids[-1]) if ids else None, day or len(ids) + 1)
        lines += tomorrow_lines(plan, day or 0)
    lines += ["", f"TODAY'S {kind}", grounding_block(item),
              f"  the app will play: {'the original verse, then ' if has_sanskrit else ''}\"In plain words: {item.get('line') or ''}\""]
    if kind == "VERSE" and item.get("id"):
        lines += [f"  {x}" for x in PL.research(item["id"])]
    if shown.get("meaning"):
        lines.append(f"\nThe meaning on their screen (stay consistent, say it fresh): {shown['meaning']}")
    if shown.get("for_you"):
        lines.append(f"\"For you\" on their screen (stay consistent, do not repeat it): {shown['for_you']}")
    return "\n".join(lines)


SPEAKER_ALIAS = {"Hamsa": ["swan"]}   # a speaker the narration names in English ("a golden swan tells the Sadhyas")


def _names(item: dict) -> List[str]:
    if item.get("kind") == "story":
        return [c.split()[0] for c in item.get("characters") or [] if c]
    sp = (item.get("speaker") or "").split()
    if not sp:
        return []
    name = sp[-1] if sp[0].lower() in ("swami", "sage", "king", "queen", "lord") and len(sp) > 1 else sp[0]
    return [name] + SPEAKER_ALIAS.get(name, [])


FIELD_WORDS = {"open_moment": (6, 22), "open_picked": (3, 12), "open_verse": (9, 36)}


def _fit_sentences(t: str, hi: int, clause: bool = False) -> str:
    """Whole sentences from the start, up to hi words; "" if even the first is longer. clause: a first sentence that is
    too long is cut at its last comma inside the limit ("You sit at dinner, his plate untouched, and ..." → "You sit
    at dinner, his plate untouched.")."""
    out, n = [], 0
    for sent in re.split(r"(?<=[.!?])\s+", t.strip()):
        k = len(WORD_RE.findall(sent))
        if n + k > hi:
            if not out and clause:
                head = sent.split(", ")
                while len(head) > 1 and len(WORD_RE.findall(", ".join(head))) > hi:
                    head.pop()
                cut = ", ".join(head).rstrip(" ,;")
                if len(head) > 1 or len(WORD_RE.findall(cut)) <= hi:
                    return cut if cut.endswith((".", "?", "!")) else cut + "."
            break
        out.append(sent)
        n += k
    return " ".join(out)


def join_open(raw: dict, day1: bool, feeling: Optional[str] = None) -> Tuple[Optional[str], str]:
    """The open from its pieces: the moment, the "picked for you" line on Day 1, and the verse. A long piece keeps its
    first whole sentences (the verse half must still name its speaker: check_open). When the whole runs past OPEN_WORDS
    the picked line goes first, then the moment is cut. A model that wrote one "open" instead is taken as it is."""
    if not any(k in raw for k in FIELD_WORDS):
        return (raw.get("open") if isinstance(raw.get("open"), str) else None), "one_piece"
    words = lambda t: len(WORD_RE.findall(t or ""))
    if day1 and feeling is not None:   # the picked line is ours (FEEL_PICK); whatever the model wrote for it is ignored
        raw = {**raw, "open_picked": picked_line(feeling)}
    got = {}
    for k in (["open_moment", "open_picked", "open_verse"] if day1 else ["open_moment", "open_verse"]):
        t = raw.get(k)
        t = t.strip() if isinstance(t, str) else ""
        lo, hi = FIELD_WORDS[k]
        if k != "open_picked" and words(t) > hi:   # whole sentences from the start; check_open then makes sure the verse half still names its speaker
            t = _fit_sentences(t, hi, clause=k == "open_moment")
        if lo <= words(t) <= hi:
            got[k] = t
        elif k != "open_picked":   # the hook still stands without the picked line, never without the other two
            return None, f"{k}:words:{words(t)}"
    if sum(map(words, got.values())) > OPEN_WORDS[1]:   # the moment gives way first; the picked line only if it must
        room = OPEN_WORDS[1] - words(got["open_verse"]) - words(got.get("open_picked"))
        cut = _fit_sentences(got["open_moment"], room, clause=True)
        if words(cut) < FIELD_WORDS["open_moment"][0]:
            got.pop("open_picked", None)
            cut = _fit_sentences(got["open_moment"], OPEN_WORDS[1] - words(got["open_verse"]), clause=True)
        if words(cut) < FIELD_WORDS["open_moment"][0]:
            return None, "open:too_long"
        got["open_moment"] = cut
    return " ".join(got[k] for k in ("open_moment", "open_picked", "open_verse") if got.get(k)), ""


def check_open(text, item: dict) -> Tuple[Optional[str], str]:
    """The open is the hook: long enough to carry both halves, never trimmed, and it names who speaks the verse."""
    if not isinstance(text, str) or not text.strip():
        return None, "missing"
    n = len(WORD_RE.findall(text))
    if not OPEN_WORDS[0] <= n <= OPEN_WORDS[1]:
        return None, f"open_words:{n}"
    names = _names(item)
    if names and not any(re.search(rf"\b{re.escape(x)}\b", text, re.I) for x in names):
        return None, "no_hook"
    return text, ""


TOLD_RE = re.compile(r"\byou (?:told|tapped|picked|chose|selected|shared|mentioned|said|wrote)\b(?! (?:yourself|no\b))", re.I)


def check_part(o, text: str) -> Optional[str]:
    """plans.check, except that a person the tapped situation brings in (a parent, for "I lost a parent") is theirs; and
    never a line that reads their answers back ("you told us", "you picked")."""
    if TOLD_RE.search(text or ""):
        return "reads_answers_back"
    why = PL.check(o, text)
    if why and why.startswith("invented person:"):
        who = why.split(":", 1)[1].strip()
        if who in allowed_people(o.note, o.stages, [o.situation]):
            return None
    return why


def next_day(plan: Optional[dict], day: int) -> Optional[dict]:
    """Tomorrow, as the close may preview it: what it looks at and who speaks (or whose story it is). None after Day 7."""
    from v2 import api as A
    d = next((x for x in (plan or {}).get("days", []) if x["day"] == day + 1), None)
    if d is None:
        return None
    out = {"day": d["day"], "step": WEEK_STEP.get(d.get("job"), ""), "heading": d.get("heading")}
    if d.get("verse") and A.E is not None and d["verse"] in A.E.verses:
        v = A.E.verses[d["verse"]]
        out["setting"] = " ".join((v.get("setting") or "").split()[:40]) or None
        ls = v.get("listener") if (v.get("listener") or "").strip().lower() not in ("", "reader", "the reader", "self", "all") else None
        out["who"] = f"{v.get('speaker')}, to {ls}" if v.get("speaker") and ls else v.get("speaker")
    elif d.get("story"):
        st = d["story"]
        r = (A.E.stories.get(st.get("id")) or {}) if A.E is not None else {}
        out["story"] = st.get("title") or r.get("title")
        if d.get("story_role") == "mirror":
            out["careful"] = "do not say how the story ends"
    return out


def tomorrow_lines(plan: Optional[dict], day: int) -> List[str]:
    t = next_day(plan, day)
    if plan is not None and t is None and day >= 7:
        return ["Tomorrow: the week ends today. Next they choose: stay with this and go deeper, or begin on what comes next."]
    if t is None:
        return ["Tomorrow: the next step of their week (the plan was not sent: keep the preview general, no names)."]
    bits = [f"Tomorrow (Day {t['day']}): {t['step'] or t.get('heading') or 'the next step'}"]
    if t.get("heading"):
        bits.append(f"its title: {t['heading']}")
    if t.get("who"):
        bits.append(f"who speaks its verse: {t['who']}")
    if t.get("setting"):
        bits.append(f"its setting (the only source for who they are): {t['setting']}")
    if t.get("story"):
        bits.append(f"its story: {t['story']}")
    if t.get("careful"):
        bits.append(t["careful"])
    return ["; ".join(bits)]


def composed_close(plan: Optional[dict], day: int) -> str:
    """The preview of tomorrow when the model's close was dropped: plain, true, from the plan."""
    t = next_day(plan, day)
    if plan is not None and t is None and day >= 7:
        return "That is the week. From here, you can stay with this and go deeper, or begin on what comes next."
    step = (t or {}).get("step") or (coming_steps(plan) or list(WEEK_STEP.values()))[0]
    out = f"Tomorrow, we look at {step}."
    if day == 1:
        rest = [x for x in coming_steps(plan) if x != step][:2]
        out += f" Later this week, {' and '.join(rest)}." if rest else ""
    return out


def hook_first(parts: List[Tuple[str, str]]) -> List[Tuple[str, str]]:
    """With no written open, the plain line goes first, so the verse's idea is in the first seconds. It is said again
    after the recitation, where it translates what was just heard."""
    if not parts or parts[0][0] == "open":
        return parts
    line = next((t for k, t in parts if k == "line"), None)
    if not line:
        return parts
    return [("open", re.sub(r"^\s*In plain words:\s*", "", line))] + parts


NOT_A_LISTENER = {"reader", "the reader", "himself", "herself", "themselves", "self", "all", "everyone"}


def spoken_item(item: dict) -> dict:
    """The item with names as they should be heard: "Krishna (message to Yashoda)" is Krishna, and a verse said to the
    reader or to oneself has no listener to hand over to ("Bhartrihari said to Reader:")."""
    out = dict(item)
    if out.get("speaker"):
        out["speaker"] = re.sub(r"\s*\([^)]*\)", "", out["speaker"]).strip()
    if (out.get("listener") or "").strip().lower() in NOT_A_LISTENER:
        out["listener"] = None
    return out


QUOTE_STOP = re.compile(r'([.!?]["\u201d])\.$')  # a quoted line ends once: "...monsoon rivers." not "...monsoon rivers.".


CAP_RE = re.compile(r"\b[A-Z][A-Za-z]{2,}\b")
TITLES = {"king", "queen", "lord", "sage", "prince", "princess", "swami", "teacher", "mother", "father", "and", "the",
          "tomorrow", "yesterday", "today"}   # capitalised words the cleaner may drop or keep that are not names


def names_stripped(raw: str, cleaned: str) -> bool:
    """The shared cleaner (ui_line) deletes names it can't find in the source and keeps the rest, which leaves sentences
    like "Krishna has just killed and remains in Mathura far" or "Draupadi, daughter,". A part that lost a name is refused."""
    kept = {w.lower() for w in re.findall(r"[A-Za-z]+", cleaned)}   # "Krishna's" keeps Krishna
    head = raw[: len(cleaned)]   # a trimmed part keeps its start; a stripped one is shorter, so the lost name falls inside
    return any(w.lower() not in kept and w.lower() not in TITLES for w in CAP_RE.findall(head))


def fix_speaker(scene: str, item: dict) -> str:
    """The scene's last line hands over to whoever speaks the verse; any other name there is replaced."""
    names = _names(item)
    sents = re.split(r"(?<=[.!?])\s+", (scene or "").strip())
    if not names or item.get("kind") == "story" or not sents or not sents[-1].endswith(":"):
        return scene
    if any(re.search(rf"\b{re.escape(n)}\b", sents[-1], re.I) for n in names) or not CAP_RE.search(sents[-1].replace("And ", "", 1)):
        return scene
    return " ".join(sents[:-1] + [f"{item['speaker']} said:"])


def no_readback(text: Optional[str]) -> Optional[str]:
    """A screen line used as a fallback, less any sentence that reads their answers back ("you tapped that...")."""
    if not text:
        return text
    keep = [x for x in re.split(r"(?<=[.!?])\s+", text.strip()) if not TOLD_RE.search(x)]
    return " ".join(keep) or None


DANGLING_HANDOVER = re.compile(r"[.,;]?\s*(?:and\s+|then\s+)?(?:he|she|they|[A-Z][a-z]+)\s+(?:says|said|puts it this way|tells (?:him|her|them))\s*:\s*$", re.I)
ANCHOR_PARTS = ("open", "for_you")   # the parts that carry them: without these the day has lost its person
RETRY_PARTS = ANCHOR_PARTS + ("unpack",)   # a lost unpack falls back to one bare line of meaning, so it earns a retry too

# Well-known houses, places and groups that frame who is speaking ("Draupadi, wife of the Pandavas"). The shared cleaner
# deletes any name it can't find in the source, which garbles the sentence, so these count as known for the audio.
FRAME_NAMES = ("Pandavas Kauravas Pandava Kaurava Kuru Kurukshetra Hastinapura Hastinapur Indraprastha Ayodhya Lanka "
               "Mithila Kishkindha Dandaka Chitrakoot Panchavati Vrindavan Mathura Dwarka Gokul Raghu Raghus Ikshvaku "
               "Videha Kosala Kashi Ganga Yamuna Sarayu Himalaya Himalayas Vedas Veda Upanishads")

# Day N opens circle the same situation from a new side each day, so a week of mornings does not start on one scene.
OPEN_ANGLE = {
    2: "the quiet hour after the hard moment, when no one is watching",
    3: "another person in it: something they say or do",
    4: "what it does to the body: hands, breath, sleep, appetite",
    5: "a small object or a place that carries it",
    6: "the moment they could do one small thing differently",
    7: "the week looked back on: what has moved, however little",
}


def open_angle(day: Optional[int]) -> str:
    return OPEN_ANGLE[(((day or 2) - 2) % 6) + 2]


PROMPT_VERSION = hashlib.sha1(f"{ONBOARDING_PROMPT}|{DAY_PROMPT}|{sorted(GENERATION.items())}|{sorted(WEEK_STEP.items())}|{sorted(OPEN_ANGLE.items())}".encode()).hexdigest()[:10]


def write(o, item: dict, shown: Dict[str, Optional[str]], sanskrit: Optional[str], day1: bool, plan: Optional[dict],
          day: Optional[int], previous: Optional[Sequence[str]] = None) -> Tuple[List[Tuple[str, str]], List[str]]:
    """→ (the script as (kind, text) in spoken order, flags). Never fails: what the model can't give is composed. When
    the open or for_you fails the checks, the model is asked once more and the better answer kept."""
    from v2.api import sarvam
    item = spoken_item(item)
    flags = [f"listen_v2:{'onboarding' if day1 else 'day'}", f"lprompt:{PROMPT_VERSION}"]
    base = fallback_parts(item, {k: no_readback(v) for k, v in shown.items()})
    base["close"] = composed_close(plan, 1 if day1 else (day or 0))
    ids = [] if day1 else previous_ids(plan, day, previous)
    ysrc = yesterday_source(brief(ids[-1])) if ids else ""
    seen = {**item, "frame": FRAME_NAMES, **({"yesterday": ysrc} if ysrc else {})}   # yesterday's names may be used today
    people = allowed_people(o.note, o.stages, [o.situation])
    system = ONBOARDING_PROMPT if day1 else DAY_PROMPT
    msg = user_message(o, item, shown, bool(sanskrit), day1, plan, day, previous)

    def one(temperature: float) -> Tuple[Dict[str, str], Dict[str, str]]:
        raw = sarvam(system, msg, 1100, temperature) or {}
        raw = {k: PL.undash(x) if isinstance(x, str) else x for k, x in raw.items()}
        bad: Dict[str, str] = {}
        joined, why = join_open(raw, day1, o.feeling) if raw else (None, "empty")
        op, why = check_open(joined, item) if joined else (None, why)
        if op:
            raw["open"] = op
        for k in FIELD_WORDS:
            raw.pop(k, None)
        if not op and raw:
            bad["open"] = why
            raw.pop("open", None)
        body = {k: v for k, v in raw.items() if k != "close"}
        good, more = check_parts(body, seen, "none", people) if raw else ({}, {"all": "empty"})
        more.pop("close", None)
        if raw.get("close"):  # the close previews tomorrow, so it may name tomorrow's speaker or story; nothing else may
            t = next_day(plan, 1 if day1 else (day or 0)) or {}
            ahead = {**seen, "tomorrow": " ".join(x for x in (t.get("who"), t.get("story")) if x)}
            got, why = check_parts({"close": raw["close"]}, ahead, "none", people)
            if "close" in got:
                good["close"] = got["close"]
            else:
                more["close"] = why.get("close", "dropped")
        elif raw:
            more["close"] = "missing"
        bad.update({k: v for k, v in more.items() if k not in bad})
        for k in list(good):
            why = check_part(o, good[k]) or ("name_stripped" if isinstance(raw.get(k), str) and names_stripped(raw[k], good[k]) else None)
            if why:
                bad[k] = why
                good.pop(k)
        if "scene" in good:
            good["scene"] = fix_speaker(PL.DOUBLE_HANDOVER.sub(" ", good["scene"]), item)
            if item.get("kind") == "story" and not item.get("line"):   # nothing is played after it, so hand over to no one
                good["scene"] = DANGLING_HANDOVER.sub(".", good["scene"]).replace("..", ".")
        return good, bad

    good, bad = one(0.55)
    if not all(k in good for k in RETRY_PARTS):
        g2, b2 = one(0.7)
        rank = lambda g: (sum(k in g for k in ANCHOR_PARTS), "unpack" in g, len(g))
        first, other = (g2, good) if rank(g2) > rank(good) else (good, g2)
        flags.append(f"script:retry:{'second' if first is g2 else 'first'}")
        good = {**other, **first}
        bad = {k: v for k, v in {**b2, **bad}.items() if k not in good}
    if bad:
        flags.append("script:dropped:" + ",".join(f"{k}={v}" for k, v in sorted(bad.items())))
    flags.append(f"script:written:{len(good)}/5")
    parts = {**base, **good}
    if "open" not in good:
        parts.pop("open", None)
    seq = [(k, QUOTE_STOP.sub(r"\1", t)) for k, t in assemble(item, parts, sanskrit)]
    return hook_first(seq), flags
