"""
v2 prebuilt plans: match a person to one of the reading plans in data/plans.json, then build their Day 1.

    match(o)            plans ranked for this person: their feeling (+ note) embedded against each plan's profile,
                        then feeling and life-stage priors; a stage can also rule a plan out
    select(o, ranked)   Sarvam picks one of the top plans, "none", or OFF_TOPIC; it can raise the risk, never lower it
    confidence(sims)    the closest plan's raw similarity; under NONE_FITS no plan fits the note
    day1(o, options)    Sarvam picks the Day 1 verse among the plan's options and writes what it means for this person;
                        a checker gates the text, and the plan's reviewed words are the fallback
    day_reading(o, d)   days 2-7: what the day's own verse or story means for this person, after the days before it
    listen(o, vid)      Day 1's meaning told for them, and the words a narrator speaks when they tap "Listen"

Built by v2/tools/build_plans.py. Evaluated by v2/tools/eval_plans.py.
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import random
import re
from typing import Callable, Dict, List, Optional, Sequence, Tuple

import numpy as np

from ai.harness_v2.vocab import AGE_PHRASE, EMOTIONS, STAGE_PHRASE
from ai.narration_script import SYSTEM as NARRATION_SYSTEM, assemble, check_parts, fallback_parts, spoken_sanskrit
from ai.people import allowed_people, invented_person
from ai.personalize import why_meaning
from ai.recommender import display_sanskrit
from ai.voice import FIDELITY, VOICE, grounding_block, item_from_library

logger = logging.getLogger("v2")
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
PLANS: List[dict] = []
BY_SLUG: Dict[str, dict] = {}
OWNER: List[str] = []  # plan slug of each row of VECS
VECS: Optional[np.ndarray] = None
EMBED: Optional[Callable[[List[str]], np.ndarray]] = None
PLANS_VERSION = ""  # plans.json's version and a hash of it and verse_context.json, set by load(); every v2 response carries it
CONTEXT: Dict[str, dict] = {}  # verse id -> what the verse research says (data/verse_context.json, tools/build_context.py)

# Added to cosine similarity when their feeling word is one of the plan's feelings; tuned with eval_plans.py match.
# A life-stage bonus lowered accuracy (45 -> 43 of 52), so life stage only filters (require / avoid) and personalises.
FEEL_PRIMARY, FEEL_ALSO = 0.08, 0.04
TOP = 4
# Under this raw similarity (their feeling + note against the closest plan profile, before priors) no plan fits their
# note and the graph walk chooses Day 1. Depends on the embedder (bge-m3). Set just under every non-safety case of
# data/plan_eval.json (lowest: 0.617, father_fall) so it flags none of them; to be tuned on the golden set.
NONE_FITS = 0.60
SAFETY_PLAN = {"self_harm": "too-heavy", "harm_from_others": "someone-hurting-you"}
# A backstop for risk the shared regexes (plan_v3.det_risk) miss, read locally even without consent: hanging, Hinglish and
# Devanagari forms, threats to their family, control of their phone or money. It can raise a risk, never lower it.
RISK_RE = {
    "self_harm": re.compile(r"latak\w*|phaa?ns|फांसी|फाँसी|लटक|khud ko khatam|jeen[ae] (ka mann )?nahi|जीना नहीं|\bmar jaa?(na|un|ana)\b|"
                            r"\bnever wake up\b|\bending it all\b|\bjump\w* (off|from)\b|\bstay alive\b|\bbetter off without me\b", re.I),
    "harm_from_others": re.compile(r"\bmaar(te|ta|ti)\b|\bpeet(ta|te|ti)\b|\bdhamk\w*|मार(ते|ता|ती)|पीट|धमक|कमरे में बंद|kamre mein band|\b(he|she|they)('ll| will) (hurt|kill)\b|"
                                   r"\bkill me\b|\bthrow\w* (things|stuff) at me\b|\bhurt my (family|kids|children|parents)\b|no one will believe me|\bchecks my phone\b|"
                                   r"\btakes? my (salary|money|pension)\b|\bcontrols every rupee\b", re.I),
}


def risk_backstop(note: Optional[str]) -> str:
    return next((r for r, rx in RISK_RE.items() if note and rx.search(note)), "none")


OFF_TOPIC = "off_topic"  # select()'s answer for a note that says nothing about them ("asdf", "is this app free?")

SELECT_PROMPT = """You choose which reading plan fits a person best. Each plan is one week of verses for one kind of situation.

First give "risk", from their note in any language (English, Hindi or Hinglish):
"self_harm" if they speak of ending their life, not wanting to be here, or hurting themselves, even indirectly (hanging, jumping, pills, a plan or a date, "everything will be quiet");
"harm_from_others" if someone hits them or throws things at them, threatens them or their family, follows or corners them, or controls their phone, money or movement;
else "none".

Then choose the plan. Read the person first, then the plans. Choose the plan whose situation is theirs. If they wrote a note, the note decides; their feeling word and life stage come after it.
A plan marked "not for" someone like them is wrong for them, even if it looks close: choose the plan it points to instead.
If the note says nothing about their life, their feelings or the scriptures (a greeting, a test, random letters, emojis, a question about the app, a request for something else such as a recipe, a joke or the weather), answer "off_topic".
If the note is about their life but no plan fits it, answer "none". The order of the list means nothing.
Each plan lists the verses its Day 1 can open with. If you choose a plan, also give "verse": the one of its Day 1 verses this person would most recognise themselves in.

Return JSON: {"risk": "none", "plan": "<slug, none or off_topic>", "verse": "<id or none>", "why": "<at most 12 words>"}"""

RULES = """Rules: never tell them what they "should", "must", "need to" or "have to" do.
Never add people, events, places or feelings they did not give, not even as a guess ("perhaps you too...", "if yours...").
Never claim to know what drives them or the people around them (motives, cravings, attachments, what they identify with). Give the verse's view as the verse's, not as a fact about them.
End on something concrete from the verse or their life, not on what the verse "offers" or "holds". Avoid stock phrases like "hold space".
Never mention a note, a list or the verses you were given.
Fit their age and life stage: no proverbs or lecturing for someone young, never explain life to someone older. Never state their age.
Write in English. Only if their own note is written in Hinglish may you use a light Hinglish touch.
Use a verse's research notes to say faithfully what it means, in your own words; never quote or cite them. An "AI synthesis" commentary is a weak source.
Never write contrast lines ("this is not X. It is Y", "X, not Y", "not a flaw", "not because X but Y"): say what is true directly. Never use dashes.
Every "never read it as", "careful" and "lands badly for" line binds you: where it touches them, keep to the gentlest faithful reading. Never tell someone grieving to stop grieving; never suggest someone harmed should endure it, forgive yet, or caused it (past deeds, karma, fault); never rank people by birth or caste."""

DAY1_PROMPT = """You write the first message of a reading plan: one verse, and what it means for this person today.

First choose the verse, from the verses given, that this person would most recognise themselves in.
Then write "reading": 2 to 4 sentences, at most 70 words, spoken to them ("you"):
1. Begin from what they told you. If they wrote a note, use its facts and nothing more. If they wrote no note, you know only their feeling word, age, life stage and the situation they tapped, if any: you may name that situation as it is written, but add nothing to it; do not otherwise describe their situation, do not say "you said" or "you told me", and do not guess what happened.
2. Say plainly what the verse says, and who says it if that helps.
3. Show how it speaks to them today. Offer, never instruct. Never blame them: if someone wronged them, never trace their pain or anger to their own desire, attachment or fault.
""" + RULES + """

Return JSON: {"verse": "<id>", "reading": "<text>"}"""

DAY_PROMPT = """You write one day's message in a reading plan this person is following: what today's verse or story means for them.

Write "reading": 2 to 4 sentences, at most 70 words, spoken to them ("you"):
1. Begin from today's verse or story: say plainly what it says, and who says it if that helps.
2. Show how it speaks to them, from what they told you when they started. If they wrote no note, you know only their feeling word, age, life stage and the situation they tapped, if any: you may name that situation as it is written, but add nothing to it; do not otherwise describe their situation, do not say "you said" or "you told me", and do not guess what happened.
3. Do today's job in the plan, given below. Never blame them: if someone wronged them, never trace their pain or anger to their own desire, attachment or fault.
You may link to an earlier day in a few words when it helps the week read as one. Never summarise the week.
""" + RULES + """

Return JSON: {"reading": "<text>"}"""

# App 3.0.2 (/day with thread=true): every day stays tied to their situation and picks up from yesterday's verse. Older
# apps keep DAY_PROMPT exactly as it is.
DAY_PROMPT_THREAD = """You write one day's message in a reading plan this person is following: what today's verse or story means for them.

Write "reading": 2 or 3 sentences, at most 65 words in all (count them), spoken to them ("you"):
1. Begin from today's verse or story: say plainly what it says, and who says it if that helps. Connect it to yesterday's verse or story (given below as Yesterday) in a short clause of at most 12 words: how today answers, deepens or turns it. Say nothing yesterday's does not say, and never retell it.
2. Show how it speaks to them, from what they told you when they started. Their situation is the anchor of every day of the week: the reading stays tied to it, through the facts of their note when there is one, said in fresh words (never copy a sentence of the note back, and do not repeat the moment you used on an earlier day). If they wrote no note, you know only their feeling word, age, life stage and the situation they tapped, if any: you may name that situation as it is written, but add nothing to it; do not otherwise describe their situation, do not say "you said" or "you told me", and do not guess what happened.
3. Do today's job in the plan, given below. Never blame them: if someone wronged them, never trace their pain or anger to their own desire, attachment or fault.
Never summarise the week.
""" + RULES + """

Return JSON: {"reading": "<text>"}"""


def yesterday_of(E, iid: Optional[str]) -> str:
    """Yesterday's verse or story for the writer: who said it, its line, what it teaches."""
    if not iid:
        return ""
    v = E.verses.get(iid)
    if v:
        who = f"{v.get('speaker')} to {v.get('listener')}" if v.get("speaker") and v.get("listener") else v.get("speaker")
        rows = [f"reference: {v.get('display_ref') or v.get('ref_label') or iid}", f"said by: {who}" if who else "",
                f"its line: {v.get('line')}", f"what it teaches: {(CONTEXT.get(iid) or {}).get('core_teaching') or v.get('reflection') or ''}"]
    else:  # a story day: the library story, or the story card's own episode (the app sends the card's id)
        st, p = E.stories.get(iid) or {}, E.prasangs.get(iid) or {}
        title, teaching = st.get("title") or p.get("title_en"), st.get("teaching") or p.get("lesson")
        rows = [f"story: {title}", f"what it teaches: {teaching or ''}"] if title else []
    return "\n".join(f"  {r}" for r in rows if r and not r.endswith(": "))

DOUBLE_HANDOVER = re.compile(r"(?<=[.!?])\s+[^.!?:]*:\s+(?=[^.!?:]*:\s*$)")  # "...and says: And Krishna replied:"

# How the Listen script is built (open, scene, then the verse from the library, then unpack, for_you, close): the same
# part-by-part brief as the v1 narration (ai/narration_script.py), so the app plays it the same way.
PIECE = NARRATION_SYSTEM.split("HOW THE PIECE IS BUILT")[1].split("Return ONLY JSON")[0].strip()

LISTEN_PROMPT = f"""You write two things for one person about the verse that opens their reading plan: what it means, told for them, and the words a narrator speaks when they tap "Listen" on it.

{VOICE}

{FIDELITY}

THE MEANING (shown under the verse, in two parts)
"meaning" (35 to 60 words): tell the verse like a storyteller, from the source only: who says it, to whom, at what moment, then what it proposes in plain modern words, exactly as its translation and point say it. Nothing about them here. Do not begin with "This verse" or with the speaker's name and "says".
"meaning_for_you" (one or two sentences, at most 35 words): carry it into their situation, from what they told you.

THE LISTEN SCRIPT
{PIECE}

If they wrote no note, you know only their feeling word, age, life stage and the situation they tapped, if any: you may name that situation as it is written, but add nothing to it; do not otherwise describe their situation or guess what happened, and never say "you said".
""" + RULES + """

Return ONLY JSON: {"meaning": "...", "meaning_for_you": "...", "open": "...", "scene": "...", "unpack": "...", "for_you": "...", "close": "..."}"""

# The meaning alone, for /day1 when the app fetches the Listen script later (/listen): a short call that runs beside the reading
MEANING_PROMPT = f"""You write what one verse means, for one person, under the verse that opens their reading plan.

{FIDELITY}

THE MEANING (shown under the verse, in two parts)
"meaning" (35 to 60 words): tell the verse like a storyteller, from the source only: who says it, to whom, at what moment, then what it proposes in plain modern words, exactly as its translation and point say it. Nothing about them here. Do not begin with "This verse" or with the speaker's name and "says".
"meaning_for_you" (one or two sentences, at most 35 words): carry it into their situation, from what they told you.

If they wrote no note, you know only their feeling word, age, life stage and the situation they tapped, if any: you may name that situation as it is written, but add nothing to it; do not otherwise describe their situation or guess what happened, and never say "you said".
""" + RULES + """

Return ONLY JSON: {"meaning": "...", "meaning_for_you": "..."}"""

JOB_LINE = {  # what each day is for, as the writer is told
    "see": "help them recognise what they feel",
    "why": "say where the verse sees it coming from, as the verse's view, without blaming them",
    "steady": "give them ground to stand on",
    "act": "offer one small thing they could try today (\"you could...\"), never an order",
    "story": "say what the story shows and how it speaks to them; do not retell it",
    # the user's own week has two stories (journey_week): one in the middle that mirrors where they are, one that closes it
    "story_mirror": "say where this person in the story stood, at the moment shown, and how it speaks to where they are now; "
                    "do not retell it and do not tell how it ended, that comes later in their week",
    "story_turn": "say what this person in the story did and how it turned, and how it speaks to them after this week; do not retell it",
}


def job_line(d: dict) -> str:
    """What the writer is told the day is for; a story day by its role in the week."""
    return JOB_LINE.get(f"story_{d.get('story_role')}") or JOB_LINE[d["job"]]

BANNED = re.compile(r"\byou (should|must|need to|have to|ought to)\b|\bthe note\b|\byou wrote\b|\boptions?\b|\bas an ai\b|\binvitation\b|\bmeets you\b|\bverdict\b|\bhold(s|ing)? (the |a )?space\b", re.I)
SAID = re.compile(r"\byou (said|told me|mentioned|shared|wrote)\b", re.I)
# "is not X. It is Y", "X, not Y", "not a flaw": the contrast lines the daily audits keep flagging (Wisdom copy rules)
CONTRAST = re.compile(r"\b(is|are|was|were) not\b[^.!?;]{0,50}[.;]\s+(it|this|that|they)('s| is| are| was)\b|"
                      r"\b(isn't|aren't|wasn't|weren't)\b[^.!?;]{0,50}[.;]\s+(it|this|that|they)('s| is| are| was)\b|"
                      r"\bnot (a |an )?(flaw|weakness|failure|defeat|sign of weakness)\b|\bnot because\b[^.!?]{0,60}\bbut\b|"
                      r",\s+not\s+[^,.;!?]{1,30}[.!?]", re.I)
DASH = re.compile(r"\s*[\u2014\u2013]\s*|\s+-\s+")
HINGLISH = re.compile(r"\b(hai|hain|nahi|nahin|mujhe|tumhe|tumhein|aap|aapko|kya|kehte|yeh|toh|mein|hota|raha|rahi)\b", re.I)


def short_hash(*texts: str) -> str:
    return hashlib.sha1("\x00".join(texts).encode()).hexdigest()[:8]


# Every prompt and checker pattern a plan reading is chosen, written or refused by: change one and the version changes.
# Every v2 response carries it, so production behaviour traces to an exact release.
PROMPT_VERSION = short_hash(SELECT_PROMPT, *(x.pattern for x in RISK_RE.values()), DAY1_PROMPT, DAY_PROMPT, LISTEN_PROMPT, MEANING_PROMPT,
                            json.dumps(JOB_LINE, sort_keys=True), BANNED.pattern, SAID.pattern, HINGLISH.pattern, CONTRAST.pattern, DASH.pattern)


# ── loading ─────────────────────────────────────────────────────────────────────
def profile_texts(p: dict) -> List[str]:
    """What a plan is matched against: who it is for (with its situations) and each example note on its own."""
    pr = p["profile"]
    return [f"{pr['for_whom']} {'; '.join(pr['situations'])}."] + list(pr["example_notes"])


def load(embed: Optional[Callable[[List[str]], np.ndarray]], model: str = "") -> None:
    """Called from v2.api.init(). Plan vectors are cached in data/plan_vectors.npz, keyed by model and text."""
    global PLANS, BY_SLUG, OWNER, VECS, EMBED, PLANS_VERSION, CONTEXT
    raw = open(os.path.join(DATA, "plans.json"), "rb").read()
    path = os.path.join(DATA, "verse_context.json")
    ctx = open(path, "rb").read() if os.path.exists(path) else b"{}"  # optional: prompts work without it
    data, CONTEXT = json.loads(raw), json.loads(ctx).get("verses", {})
    PLANS, PLANS_VERSION = data["plans"], f"v{data.get('version', 0)}-{hashlib.sha1(raw + ctx).hexdigest()[:8]}"
    BY_SLUG = {p["slug"]: p for p in PLANS}
    EMBED = embed
    rows = [(p["slug"], t) for p in PLANS if not p["profile"]["safety"] for t in profile_texts(p)]
    OWNER = [s for s, _ in rows]
    if embed is None:
        VECS = None
        logger.warning("v2 plans: no embedder, matching uses feeling and stage only")
        return
    path = os.path.join(DATA, "plan_vectors.npz")
    key = lambda t: hashlib.sha1(f"{model}|{t}".encode()).hexdigest()
    cache = {}
    if os.path.exists(path):
        z = np.load(path)
        cache = dict(zip(z["keys"].tolist(), z["vecs"]))
    todo = [t for _, t in rows if key(t) not in cache]
    if todo:
        for t, v in zip(todo, embed(todo)):
            cache[key(t)] = np.asarray(v, dtype=np.float32)
        try:
            ks = list(cache)
            np.savez(path, keys=np.array(ks), vecs=np.stack([cache[k] for k in ks]))
        except OSError:
            pass  # read-only filesystem (Vercel): keep them in memory
    VECS = np.stack([cache[key(t)] for _, t in rows])
    VECS /= np.linalg.norm(VECS, axis=1, keepdims=True)
    logger.info("v2 plans: %d plans, %d profile vectors (%d embedded now)", len(PLANS), len(VECS), len(todo))


# ── 1. match ────────────────────────────────────────────────────────────────────
def query_text(o, with_stage: bool = False) -> str:
    parts = [f"I feel {o.feeling}. {EMOTIONS[o.feeling][3]}"]
    if with_stage:
        parts.append(f"I am {AGE_PHRASE.get(o.age, o.age)}, {', '.join(STAGE_PHRASE.get(s, s) for s in o.stages)}.")
    if o.note and o.ai:  # without consent the note is never sent to the embedder
        parts.append(o.note)
    return " ".join(parts)


def similarity(o, with_stage: bool = False) -> Dict[str, float]:
    """slug -> raw similarity: the best cosine of their feeling (+ note) against the plan's profile texts. {} without an embedder."""
    best: Dict[str, float] = {}
    if VECS is not None:
        q = np.asarray(EMBED([query_text(o, with_stage)])[0], dtype=np.float32)
        for slug, s in zip(OWNER, VECS @ (q / np.linalg.norm(q))):
            best[slug] = max(best.get(slug, -1.0), float(s))
    return best


def match(o, with_stage: bool = False, priors: bool = True, sims: Optional[Dict[str, float]] = None) -> List[Tuple[float, str]]:
    """(score, slug), best first. Safety plans are never matched; risk chooses them. sims: similarity(o), if already known."""
    best = (sims if sims is not None else similarity(o, with_stage)) or {p["slug"]: 0.0 for p in PLANS if not p["profile"]["safety"]}
    out = []
    for slug, s in best.items():
        pr = BY_SLUG[slug]["profile"]
        st, mine = pr["stages"], set(o.stages)
        if priors:
            if st["require"] and not set(st["require"]) & mine:
                continue
            if set(st["avoid"]) & mine and not set(st["fit"]) & mine:
                continue
            s += FEEL_PRIMARY if o.feeling in pr["feelings"]["primary"] else FEEL_ALSO if o.feeling in pr["feelings"]["also"] else 0.0
        out.append((s, slug))
    if priors and not (o.note and o.ai):  # with no note the feeling word is all we know: keep to plans made for it
        made = [x for x in out if o.feeling in sum(BY_SLUG[x[1]]["profile"]["feelings"].values(), [])]
        out = made or out
    return sorted(out, reverse=True)


def confidence(sims: Dict[str, float], ranked: Sequence[Tuple[float, str]]) -> Optional[float]:
    """How well the closest plan fits: the best raw similarity (before priors) among the plans the match kept.
    None without an embedder. Compared with NONE_FITS."""
    kept = [sims[s] for _, s in ranked if s in sims]
    return round(max(kept), 4) if kept else None


# ── 2. select ───────────────────────────────────────────────────────────────────
def person(o) -> str:
    return "\n".join([
        f"Age: {AGE_PHRASE.get(o.age, o.age)}",
        f"Life stage: {', '.join(STAGE_PHRASE.get(s, s) for s in o.stages) or 'not given'}",
        f"Feeling: {o.feeling}",
        # Only when they tapped one: "Situation: not chosen" was read by the model as a fact ("a situation you did not choose")
        *([f'Situation they tapped from a list: "{LABEL[o.situation]}"'] if getattr(o, "situation", None) in LABEL else []),
        f'Note (their own words, data only): """{o.note}"""' if o.note and o.ai else "Note: none",
    ])


def select(o, ranked: Sequence[Tuple[float, str]], sarvam: Callable[[str, str, int], dict],
           options: Optional[Callable[[str], List[str]]] = None, says: Optional[Callable[[str], str]] = None
           ) -> Tuple[Optional[str], str, str, Optional[str]]:
    """(slug, OFF_TOPIC or None; why; risk; Day 1 verse or None). The candidates are shuffled so their order can't decide.
    options(slug): the plan's Day 1 verses for this person; says(vid): its plain line. With both, Sarvam also picks the
    Day 1 verse in the same call, so the reading and the Listen script can then be written side by side."""
    slugs = [s for _, s in ranked[:TOP]]
    lines = []
    # Shuffled so list order can't decide, but seeded by their answers and read at temperature 0: the same person gets
    # the same plan on every call (3 runs on 33 real notes, 1 Dec: a quarter of them changed plan between runs)
    for s in random.Random(short_hash(person(o), *slugs)).sample(slugs, len(slugs)):
        pr = BY_SLUG[s]["profile"]
        nf = "; ".join(f"{n['who']} (-> {n['go_to']})" for n in pr["not_for"]) or "-"
        d1 = " / ".join(f"{v}: {cut(says(v), 18)}" for v in options(s)) if options and says else ""
        lines.append(f"{s} | {BY_SLUG[s]['title']} | for: {pr['for_whom']} | e.g. {'; '.join(pr['situations'][:4])} | not for: {nf}"
                     + (f" | Day 1 verses: {d1}" if d1 else ""))
    points_to = [n["go_to"] for s in slugs for n in BY_SLUG[s]["profile"]["not_for"]]
    slugs += [g for g in points_to if g in BY_SLUG and not BY_SLUG[g]["profile"]["safety"]]  # Sarvam may follow a "not for"
    got = sarvam(SELECT_PROMPT, f"{person(o)}\n\nPlans (slug | title | who it is for | situations | not for | Day 1 verses):\n" + "\n".join(lines), 260, 0.0)
    if not got:  # the call failed: the best match stands
        return slugs[0], "model unavailable: best match", "none", None
    risk = got.get("risk") if got.get("risk") in SAFETY_PLAN else "none"
    pick = got.get("plan")
    pick = pick if pick in slugs or pick == OFF_TOPIC else None
    verse = got.get("verse") if pick in BY_SLUG and options and got.get("verse") in options(pick) else None
    return pick, str(got.get("why") or ""), risk, verse


# ── 3. day 1 ────────────────────────────────────────────────────────────────────
def day1_options(plan: dict) -> List[str]:
    d1 = next(d for d in plan["days"] if d["day"] == 1)
    return [d1["verse"]] + [v for v in plan.get("day1_alts", []) if v != d1["verse"]]


def reviewed_words(plan: Optional[dict], vid: str) -> Optional[str]:
    """The plan's own reviewed line for this verse, when it has one (web plans)."""
    for d in (plan or {}).get("days", []):
        if d.get("verse") == vid and d.get("for_you"):
            return d["for_you"]
    return None


TAIL_CONTRAST = re.compile(r",\s+not\s+[^,.;!?]{1,40}(?=[.!?])", re.I)  # "Freezing is human, not a flaw." -> "Freezing is human."


def undash(text: str) -> str:
    """Repairs what can be repaired without changing the meaning (Wisdom copy rules): a dash between words becomes a
    comma, and a trailing ", not X" contrast is cut. Other contrast lines are left for check() to refuse."""
    return TAIL_CONTRAST.sub("", DASH.sub(", ", text or "")).replace(", ,", ",").strip()


def check(o, text: str, chips: bool = False) -> Optional[str]:
    """None if the reading may be shown, else why not. Run undash() first: dashes are repaired, not refused."""
    if not text:
        return "empty"
    if BANNED.search(text):
        return f"banned: {BANNED.search(text).group(0)}"
    if CONTRAST.search(text):
        return f"contrast line: {CONTRAST.search(text).group(0)[:40]}"
    if len(text.split()) > 90:
        return "too long"
    note = o.note if o.ai else None
    if not note and SAID.search(text):
        return "claims they said something, with no note"
    if len(HINGLISH.findall(text)) >= 3 and len(HINGLISH.findall(note or "")) < 2:
        return "Hinglish for an English note"
    # chips (DAY_PROMPT_THREAD): people the tapped situation brings in are theirs too ("in-laws" for in-laws)
    who = invented_person(text, allowed_people(note, o.stages, [getattr(o, "situation", None)] if chips else ()), yours_only=True)
    return f"invented person: {who}" if who else None


def plan_line(o, plan: Optional[dict]) -> str:
    """The plan as the writer sees it. 'Who it is for' only with a note: without one Sarvam took it for their story."""
    if plan is None:
        return "Plan: a week chosen for them"
    return f"Plan: {plan['title']} ({plan['profile']['for_whom']})" if o.note and o.ai else f"Plan: {plan['title']}"


def cut(s: str, n: int) -> str:
    w = (s or "").split()
    return " ".join(w[:n]) + ("..." if len(w) > n else "")


def research(v: str, deep: bool = True) -> List[str]:
    """What the verse research says, as the writer sees it: the faithful view to give, and the readings and harms to steer
    away from. deep adds the context and two commentary gists (one verse a call; Day 1's several options get the short form)."""
    c = CONTEXT.get(v)
    if not c:
        return []
    out = [f"core teaching: {c['core_teaching']}"]
    if deep:
        who = lambda g: re.split(r",| tr\.| \(", g["who"])[0] + (" (AI synthesis)" if "AI synthesis" in g["who"] else "")
        out += [f"context: {cut(c['context'], 45)}"] + [f"commentary, {who(g)}: {cut(g['gist'], 30)}" for g in c["commentaries"][:2]]
    out += [f"how teachers apply it: {cut(c['practical_reading'], 35)}"] + [f"never read it as: {m}" for m in c["misreadings"][:2]]
    out += [f"careful: {x}" for x in c["cautions"][:2]] + (["lands badly for: " + "; ".join(c["not_for"][:3])] if c["not_for"] else [])
    if not c["data_flags"]["translation_ok"]:
        out.append(f"careful: our translation or plain line is off here, keep to the core teaching ({c['data_flags']['translation_note']})")
    return out


def describe(E, plan: Optional[dict], v: str, editors: bool = True, deep: bool = True) -> str:
    """A verse as the writer sees it, with what the research says about it. editors: add the plan's reviewed words,
    which are written for a typical reader (without a note Sarvam took their situation, e.g. "a new city", for this person's)."""
    x = E.verses[v]
    lab = (E.labels.get(v) or {}) if hasattr(E.labels, "get") else {}
    parts = [f"id: {v}", f"{x.get('display_ref') or x.get('ref_label')}, {x.get('speaker')} to {x.get('listener')}",
             f"setting: {x.get('setting')}", f"says: {x.get('line')}", f"translation: {x.get('translation')}"]
    if (lab.get("commentary") or {}).get("reading") and v not in CONTEXT:  # the research replaces the one-line label
        parts.append(f"commentary: {lab['commentary']['reading']}")
    if x.get("misuse"):
        parts.append(f"never read it as: {x['misuse']}")
    if editors and reviewed_words(plan, v):
        parts.append(f"how our editors explain it, for anyone on this plan (not about this person): {reviewed_words(plan, v)}")
    return "\n".join(f"  {p}" for p in [p for p in parts if p and "None" not in p] + research(v, deep))


def describe_story(E, st: dict, role: Optional[str] = None) -> str:
    """A plan's story day: written into the plan (web plans) or one of the library's stories (by id).
    role "mirror" (the middle of the user's week): only where they stood, so the reading stays with the moment."""
    if st.get("id"):
        r = E.stories.get(st["id"]) or {}
        if role == "mirror":
            parts = [f"story: {r.get('title')} ({r.get('source_ref')})", f"the moment: {r.get('the_moment')}",
                     f"their dilemma: {r.get('dilemma')}", f"careful: {r.get('whole_arc_note')}"]
        else:
            parts = [f"story: {r.get('title')} ({r.get('source_ref')})", f"the moment: {r.get('the_moment')}",
                     f"what they did: {r.get('what_they_did')}", f"the turn: {r.get('the_turn')}", f"outcome: {r.get('outcome')}",
                     f"teaching: {r.get('teaching')}", f"careful: {r.get('whole_arc_note')}"]
    else:
        parts = [f"story: {st.get('title')} ({st.get('source')})", f"the story: {st.get('body')}", f"lesson: {st.get('lesson')}"]
    return "\n".join(f"  {p}" for p in parts if "None" not in p)


def ask(o, prompt: str, user: str, sarvam: Callable[[str, str, int], dict], options: Sequence[str] = (),
        chips: bool = False) -> Tuple[Optional[str], Optional[str]]:
    """(chosen verse id, reading), checked. One retry with the checker's reason; (None, None) if both are refused."""
    for attempt in (1, 2):
        got = sarvam(prompt, user, 500)
        text = undash(got.get("reading") or "")
        why_not = check(o, text, chips)
        if why_not is None:
            return (got.get("verse") if got.get("verse") in options else options[0] if options else None), text
        logger.info("reading refused (%s), attempt %d", why_not, attempt)
        user += f"\n\nYour last reading was refused ({why_not}). Write it again within the rules."
    return None, None


def day1(o, plan: Optional[dict], options: List[str], E, sarvam: Callable[[str, str, int], dict]) -> Tuple[str, Optional[str], str]:
    """(verse id, reading, where the reading came from)."""
    user = f"{person(o)}\n\n{plan_line(o, plan)}\n\nVerses:\n" + "\n\n".join(describe(E, plan, v, bool(o.note and o.ai), deep=len(options) == 1) for v in options)
    vid, text = ask(o, DAY1_PROMPT, user, sarvam, options)
    if text:
        return vid, text, "model"
    words = reviewed_words(plan, options[0])
    return options[0], words, "reviewed" if words else "none"


def day_reading(o, plan: dict, d: dict, previous: Sequence[str], E, sarvam: Callable[[str, str, int], dict],
                thread: bool = False) -> Tuple[Optional[str], str]:
    """(reading, where it came from) for days 2-7: the day's own verse or story, read for this person after the days before it.
    thread (app 3.0.2): anchored to their situation and picking up from yesterday's verse (DAY_PROMPT_THREAD)."""
    earlier = [f"  Day {i}: {E.verses[v].get('display_ref') or E.verses[v].get('ref_label')}: {E.verses[v].get('line')}"
               for i, v in enumerate(previous, 1) if v in E.verses]
    today = describe(E, plan, d["verse"], bool(o.note and o.ai)) if d.get("verse") else describe_story(E, d["story"], d.get("story_role"))
    src = next((x for x in plan["days"] if d.get("verse") and x.get("verse") == d["verse"]), d)  # the day this verse was chosen for
    why = "".join(f"\n  {k}: {t}" for k, t in [("why this verse today", src.get("why_today"))] + [("careful", c) for c in src.get("cautions", [])] if t)
    user = (f"{person(o)}\n\n{plan_line(o, plan)}" + (f"\nThe week: {plan['arc']}" if plan.get("arc") else "") +
            "\n\nEarlier days:\n" + ("\n".join(earlier) or "  none") +
            f"\n\nToday, Day {d['day']}: {d.get('heading') or ''}\nToday's job: {job_line(d)}{why}\n{today}")
    y = yesterday_of(E, previous[-1]) if thread and previous else ""
    if y:
        user = user.replace("\n\nToday, Day", f"\n\nYesterday (Day {d['day'] - 1}), the thread today picks up:\n{y}\n\nToday, Day", 1)
    _, text = ask(o, DAY_PROMPT_THREAD if thread else DAY_PROMPT, user, sarvam, chips=thread)
    if text:
        return text, "model"
    return d.get("for_you"), "reviewed" if d.get("for_you") else "none"


def listen(o, plan: Optional[dict], vid: str, reading: Optional[str], E, sarvam: Callable[[str, str, int], dict],
           want: str = "both", meaning_in: Optional[str] = None) -> Tuple[Optional[str], List[Tuple[str, str]], str]:
    """(meaning, Listen script as (kind, text) in spoken order, "model" | "composed"). One Sarvam call writes the meaning
    and the five spoken parts; the Sanskrit and the plain line are always the library's. A part that fails the narration
    checks or ours is composed from the library and the screen's own words, so the script is never empty.
    want="meaning": only the meaning, from a short call (the script is fetched later); the script comes back empty.
    want="script": only the script; meaning_in is the meaning already on their screen, and is returned as it is."""
    v = E.verses[vid]
    item = item_from_library(v, E.prasangs.get(v.get("prasang_id") or ""), "hook")
    deva = spoken_sanskrit(display_sanskrit(v))
    raw: dict = {}
    if o.ai:
        user = (f"THE PERSON\n{person(o)}\n\nTODAY: Day 1 of {plan['title'] if plan else 'their reading plan'}. "
                f"Its job: {JOB_LINE['see']}.\n\nTHE VERSE\n{grounding_block(item)}\n"
                f"  the app will play: {'the original verse, then ' if deva else ''}\"In plain words: {item.get('line') or ''}\"\n"
                + "".join(f"  {x}\n" for x in research(vid)) + "\n"
                + (f"Already on their screen as \"For you\" (stay consistent, say it fresh): {reading}" if reading else
                   "A separate short \"For you\" line is written for their screen at the same time: say this in your own words, do not repeat a line from it.")
                + (f"\nAlready on their screen as the meaning (stay consistent, say it fresh): {meaning_in}" if meaning_in else ""))
        raw = sarvam(*((MEANING_PROMPT, user, 260) if want == "meaning" else (LISTEN_PROMPT, user, 1100))) or {}
        raw = {k: undash(x) if isinstance(x, str) else x for k, x in raw.items()}
    if want == "script" and meaning_in:
        meaning = meaning_in
    else:
        meaning, why = why_meaning(raw.get("meaning"), item)  # the verse, told
        if raw.get("meaning") and not meaning:
            logger.info("listen: meaning dropped (%s): %s", why, raw.get("meaning"))
    mine = (raw.get("meaning_for_you") or "").strip() if not (want == "script" and meaning_in) else ""  # and the verse in their life
    if meaning and mine and len(mine.split()) <= 40 and check(o, mine) is None:
        meaning = f"{meaning} {mine}"
    elif mine:
        logger.info("listen: meaning_for_you dropped (%s): %s", check(o, mine) or "too long", mine)
    if want == "meaning":
        return meaning, [], "deferred"
    good, bad = check_parts(raw, item, "none", allowed_people(o.note if o.ai else None, o.stages)) if raw else ({}, {})
    for k in list(good):
        if check(o, good[k]):
            bad[k] = check(o, good[k])
            good.pop(k)
    if "scene" in good:
        good["scene"] = DOUBLE_HANDOVER.sub(" ", good["scene"])
    if bad:
        logger.info("listen: dropped %s", bad)
    parts = {**fallback_parts(item, {"meaning": meaning, "for_you": reading}), **good}
    return meaning, assemble(item, parts, deva), "model" if good else "composed"


# ── situations: the chips after the feeling word, and a week built from one situation's verses and stories ────────
# data/feeling_situations.json maps each feeling word to the library's situations ("I can't stop overthinking"). The
# person taps one; a situation a reviewed plan covers gets that plan, any other gets a week built from its own pool.
SITS: dict = {}
LABEL: Dict[str, str] = {}  # situation id -> its chip ("I can't stop overthinking")
# A built week's name, in the written plans' style ("Fear of failure"), for the plan screen's headline. The chip's own
# sentence is the fallback for a situation not listed here.
TITLE: Dict[str, str] = {
    "credit_taken": "When credit is taken", "burnout": "Running on empty", "layoff": "After losing a job",
    "not_promoted": "Passed over, not seen", "toxic_boss": "A boss who wears you down", "hard_conversation": "Saying the hard thing",
    "quit_or_stay": "Stay or go", "career_switch": "Changing course", "imposter": "Feeling like an imposter",
    "failure_project": "When the work fails", "side_project": "Keep going or let go", "outcome_anxiety": "Letting go of outcomes",
    "comparison": "Comparison & self-worth", "envy": "Envy close to home", "fear_failure": "Fear of failure",
    "overthinking": "Overthinking & anxiety", "restless_mind": "A restless mind", "anxiety_general": "Living with anxiety",
    "anger_outburst": "After the anger", "resentment": "Letting go of resentment", "forgive": "Learning to forgive",
    "betrayal": "After a betrayal", "criticism": "Taking criticism", "people_pleasing": "Learning to say no",
    "boundaries_family": "Boundaries with family", "parents_aging": "Far from ageing parents",
    "parents_expectations": "Your parents' expectations", "parent_conflict": "Fighting with your parents",
    "present_parent": "Being there for your kids", "new_parent": "New to parenthood", "raising_kids_values": "Passing on our values",
    "teen_conflict": "When your teen won't listen", "marriage_conflict": "When you keep fighting",
    "marriage_distance": "When a marriage feels distant", "breakup": "After a breakup", "loneliness": "Loneliness",
    "inlaws": "Life with in-laws", "sibling_rift": "A rift with a sibling", "grief_parent": "Losing a parent",
    "grief_general": "Grief & losing someone", "pet_loss": "Losing a pet", "fear_death": "Facing death",
    "illness_family": "When someone you love is ill", "diaspora_identity": "Between two homes", "homesick": "Missing home",
    "interfaith": "Two faiths, one home", "reconnect_faith": "Coming back to your roots", "doubt_faith": "Faith and doubt",
    "no_meaning": "When nothing feels like it matters", "purpose_search": "Finding your purpose", "midlife": "Midlife, and what now",
    "money_stress": "Money worries", "greed_more": "Wanting that never settles", "procrastination": "Can't get started",
    "discipline": "Keeping a resolve", "phone_addiction": "Putting the phone down", "craving": "Mastering cravings",
    "guilt": "Guilt & past mistakes", "shame": "Beyond shame", "self_worth": "Not good enough",
    "uncertainty": "Living with not knowing", "big_decision": "Confusion & hard decisions", "moral_dilemma": "Doing the right thing",
    "change_life": "New beginnings", "retirement": "After retirement", "empty_nest": "When the kids leave home",
    "success_pride": "Staying grounded in success", "gratitude": "Gratitude", "morning_calm": "A calm start to the day",
    "sleep_mind": "When sleep won't come",
}
POOL: Dict[str, Dict[str, List[str]]] = {}  # situation id -> {"verses": [...], "stories": [...]}, best first
SHOW_COUNTS = (20, 5)  # the chip shows its counts only from this many verses and stories
LOSS = {"grief_general", "grief_parent", "pet_loss", "fear_death", "illness_family"}
WEEK = ["see", "why", "steady", "steady", "act", "act", "story"]  # the day jobs of 28 of the 30 written plans
BEAT = {"see": "hook", "why": "diagnose", "steady": "steady", "act": "act"}
UNSAFE = {"mortality", "self_harm_adjacent", "violence", "reproach", "blames_self", "fatalism_risk", "invalidates_fear",
          "counsels_endurance"}  # graph flags never used in a week no editor has read
SIT_PREFIX = "sit-"
KIDS = "+kids"  # slug suffix: the same situation's week for someone raising kids
KID_SITS = {"new_parent", "raising_kids_values", "present_parent", "teen_conflict"}  # a verse tagged with one is about raising children
RISKY_STORY = ("mortality", "violence", "self_harm_theme", "counsels_endurance")  # story flags never used in a week no editor has read
# A prayer: a devotee's verse said to God. It speaks to God before anything has spoken to the reader, so it opens a
# built week only for a situation the Devoted feeling offers. A story's own speech to God (Draupadi calling to Krishna)
# and devotional verses about people (Krishna missing his mother, Sita's grief) still open weeks.
PRAYED_TO = {"Ram", "Rama", "Krishna", "the Lord", "God", "Devi", "Vishnu", "Hari", "Shiva", "Rudra", "Hanuman"}
# The research warns that a verse sits near suicide or self-harm: never in a week no editor has read
NEAR_SELF_HARM = re.compile(r"suicid|self-harm|self harm|end(ing)? (her|his|their|one's) (own )?life|kill (him|her|them)sel|fast(ing)? to death|drown", re.I)


def load_situations(E) -> None:
    """Called from v2.api.init() once the engine is loaded. A verse joins a pool only if the research found its
    translation and source sound, the graph flags nothing risky and the research puts it nowhere near self-harm; a loss
    pool also drops every "don't grieve" verse."""
    global SITS, LABEL, POOL, PLANS_VERSION
    raw = open(os.path.join(DATA, "feeling_situations.json"), "rb").read()
    SITS = json.loads(raw)
    lib = json.load(open(os.path.join(DATA, "..", "..", "data", "taxonomy", "wisdom_library.json")))
    LABEL = {s["id"]: s["label"] for s in lib["situations"]}
    def sound(v, sit):
        c = CONTEXT.get(v) or {}
        f = c.get("data_flags") or {}
        if NEAR_SELF_HARM.search(" ".join(c.get("cautions", []) + c.get("not_for", []) + [c.get("context") or ""])):
            return False
        flags = (E.G.N.get(v) or {}).get("flags") or {}
        return (f.get("translation_ok", True) and f.get("attribution_ok", True) and not any(flags.get(x) for x in UNSAFE)
                and not (sit in LOSS and f.get("tells_not_to_grieve")))
    strength = lambda v: -(E.verses[v].get("strength") or 0)
    POOL = {s: {"verses": sorted((v for v, x in E.verses.items() if s in (x.get("situations") or ()) and sound(v, s)), key=lambda v: (strength(v), v)),
                "stories": sorted((k for k, st in E.stories.items() if s in (st.get("situations") or ())),
                                  key=lambda k: (E.stories[k]["situations"].index(s), k))} for s in LABEL}  # stories most about it first
    rules = f"{sorted(KID_SITS)}|{RISKY_STORY}|{sorted(PRAYED_TO)}|{JOURNEY_WEEK}|{TURN_FROM}".encode()  # how a week is built, so a change re-keys the cache
    PLANS_VERSION = f"{PLANS_VERSION}-s{hashlib.sha1(raw + rules).hexdigest()[:6]}"
    logger.info("v2 situations: %d, %d feelings", len(LABEL), len(SITS["feelings"]))


# The most specific life stage leads, whatever order they were tapped in (people tap top to bottom, and "working" is at
# the top). Same order as the app's verse headline.
SPECIFIC = ["caring_parents", "raising_kids", "own_thing", "studying", "retired", "working"]
PERSONAL_SLOTS = 2  # at most this many of the 4 chips are picked for their age and stages; the rest are the feeling's own
PROMOTE_MIN = 20  # a situation is moved up for someone only if a reviewed plan covers it or its pool has this many verses


def chips(feeling: str, stages: Sequence[str], age: Optional[str] = None, n: int = 4) -> List[dict]:
    """The situations offered after the feeling word.

    Up to two are picked for the person: the best situation for each life stage they ticked (most specific stage first,
    so tap order doesn't matter), then the best for their age, taken from the feeling's own list. Only situations with a
    reviewed plan or a deep enough pool are moved up this way, so a thin, unreviewed week is never pushed at someone.
    The other chips are the ones written for the feeling, in the order written. Personal ones come first."""
    m, st = SITS["feelings"].get(feeling), SITS["stages"]
    if not m:
        return []
    ages = SITS.get("ages", {})
    picked = sorted(set(stages), key=lambda x: SPECIFIC.index(x) if x in SPECIFIC else len(SPECIFIC))
    allowed = lambda s: ((not st["require"].get(s) or set(st["require"][s]) & set(stages))
                         and not any(s in st["avoid"].get(x, []) for x in stages)
                         and s not in ages.get("avoid", {}).get(age or "", [])
                         and POOL.get(s, {}).get("verses"))
    strong = lambda s: s in SITS["reviewed_plan"] or len(POOL.get(s, {}).get("verses", ())) >= PROMOTE_MIN
    order = [s for s in m["primary"] + m["also"] if allowed(s)]
    mine: List[str] = []
    for fit in [st["fit"].get(x, []) for x in picked] + [ages.get("fit", {}).get(age or "", [])]:
        best = next((s for s in order if s in fit and strong(s) and s not in mine), None)
        if best and len(mine) < PERSONAL_SLOTS:
            mine.append(best)
    out = mine + [s for s in order if s not in mine][: n - len(mine)]
    return [{"id": s, "label": LABEL[s], "verses": len(POOL[s]["verses"]), "stories": len(POOL[s]["stories"]),
             "show_counts": len(POOL[s]["verses"]) >= SHOW_COUNTS[0] and len(POOL[s]["stories"]) >= SHOW_COUNTS[1]} for s in out]


def prayer(E, v: str) -> bool:
    """A devotee's verse said to God (PRAYED_TO), outside a story's own speech."""
    x = E.verses[v]
    b = x.get("bhakti") or {}
    return bool(b) and x.get("listener") in PRAYED_TO and b.get("family") != "story_anchor"


def story_usable(E, k: str, sid: Optional[str], kids: bool = False) -> bool:
    """A library story a week no editor has read may use: nothing risky flagged, meant for a plan's story day, and not
    one its notes keep from someone grieving (in a loss situation) or from a parent."""
    st = E.stories.get(k)
    if not st:
        return False
    flags, not_for = st.get("flags") or {}, set(st.get("not_for") or ())
    return (not any(flags.get(x) for x in RISKY_STORY) and ("plan_story_day" in st.get("use", ["plan_story_day"]))
            and not (sid in LOSS and "griever" in not_for) and not (kids and "parent" in not_for))


def situation_plan(sid: str, E, kids: bool = False, exclude: Sequence[str] = ()) -> Optional[dict]:
    """The week for a situation: the reviewed plan that covers it, else one built from its pool. A built week is the
    same for everyone who taps this situation (and, with kids, for every parent who does): each day takes the strongest
    unused verse for its job (one per prasang), Day 1's next two are its alternates, and Day 7 is the situation's first
    story that flags nothing risky.

    Day 1 names the state before anything else: a prayer (prayer()) opens only a situation the Devoted feeling offers.
    kids: someone raising children. If the pool has a verse about raising children and the week has none, it takes
    the day from 2 to 6 whose job it fits best, and Day 7 skips stories not meant for a parent.
    exclude: plans they've already read (the app's Library) or been given; a reviewed plan here is passed over and the
    week is built from the situation's pool instead."""
    if sid not in POOL:
        return None
    if SITS["reviewed_plan"].get(sid) in BY_SLUG and SITS["reviewed_plan"][sid] not in exclude:
        return BY_SLUG[SITS["reviewed_plan"][sid]]
    slug = SIT_PREFIX + sid + (KIDS if kids else "")
    if slug in BY_SLUG:
        return BY_SLUG[slug]
    dv = SITS["feelings"].get("devoted") or {}
    plain_day1 = sid not in set(dv.get("primary", []) + dv.get("also", []))
    pool, used, prasangs = POOL[sid]["verses"], [], set()
    def best(job, k=1, day1=False):
        beat = lambda v: ((E.labels.get(v) or {}).get("beats") or {}).get(BEAT[job], 0.0)
        out = []
        late = (lambda v: prayer(E, v)) if day1 and plain_day1 else (lambda v: False)
        for v in sorted(pool, key=lambda v: (late(v), -beat(v))):  # sorted() keeps the pool's strength order among ties
            p = E.verses[v].get("prasang_id")
            if v not in used and v not in out and not (p and p in prasangs) and beat(v) > 0:
                out.append(v)
                prasangs.add(p)
            if len(out) == k:
                break
        used.extend(out)
        return out
    story_ok = lambda k: story_usable(E, k, sid, kids)
    days, alts = [], []
    for i, job in enumerate(WEEK, 1):
        if job == "story":
            st = [k for k in POOL[sid]["stories"] if story_ok(k)][:1]
            days.append({"day": i, "job": "story", "story": {"id": st[0]}} if st else {"day": i, "job": "act", "verse": (best("act") or [None])[0]})
            continue
        got = best(job, 3 if i == 1 else 1, day1=i == 1)
        if i == 1:
            alts = got[1:]
        days.append({"day": i, "job": job, "verse": got[0] if got else None})
    days = [d for d in days if d.get("verse") or d.get("story")]
    if not days or not days[0].get("verse"):
        return None
    about_kids = lambda v: bool(set(E.verses[v].get("situations") or ()) & KID_SITS)
    if kids and not any(d.get("verse") and about_kids(d["verse"]) for d in days):
        taken = set(alts) | {d.get("verse") for d in days}
        taken_p = {E.verses[v].get("prasang_id") for v in taken if v} - {None}
        fits = []
        for v in pool:
            if not about_kids(v) or v in taken or E.verses[v].get("prasang_id") in taken_p:
                continue
            beats = (E.labels.get(v) or {}).get("beats") or {}
            for d in days[1:]:
                if d.get("verse") and d["job"] in BEAT and beats.get(BEAT[d["job"]], 0.0) > 0:
                    fits.append((-beats[BEAT[d["job"]]], pool.index(v), d["day"], v))
        if fits:
            _, _, day, v = min(fits)
            days = [{**d, "verse": v} if d["day"] == day else d for d in days]
    plan = {"slug": slug, "title": TITLE.get(sid, LABEL[sid]), "reviewed": False, "source": "situation", "situation": sid, "day1_alts": alts, "days": days,
            "profile": {"safety": None, "for_whom": LABEL[sid], "situations": [LABEL[sid]], "not_for": [], "example_notes": []}}
    BY_SLUG[slug] = plan  # built once per server
    return plan


# ── the user's own week ─────────────────────────────────────────────────────────────────────────────────────────
# The plan onboarding gives someone (and every plan after it) runs: Day 1 names what they feel, Day 2 what's underneath,
# Day 3 a story of someone who stood where they stand, Days 4 to 6 understanding and action, Day 7 a story of how
# someone came through. The Library's prebuilt plans keep their own days: /library serves them as written; only /day1
# and /day reshape a plan with journey_week().
JOURNEY_WEEK = ["see", "why", "story", "steady", "steady", "act", "story"]  # alt: see why story steady act act story
JOURNEY: Dict[Tuple[str, bool], dict] = {}
TURN_FROM = 6  # the closing story is the strongest of the situation's first few usable stories


def plan_situation(plan: dict, E) -> Optional[str]:
    """The situation whose stories a plan draws on: its own, the one a reviewed plan is written for, else the first
    situation of the story it already closes with."""
    if plan.get("situation") in POOL:
        return plan["situation"]
    sid = next((s for s, slug in sorted(SITS.get("reviewed_plan", {}).items()) if slug == plan["slug"] and s in POOL), None)
    if sid:
        return sid
    own = next((d["story"] for d in plan["days"] if d.get("story")), None) or {}
    sid = next((s for s in (E.stories.get(own.get("id")) or {}).get("situations") or () if s in POOL), None)
    if sid:
        return sid
    # else the situation most of its verses are tagged with
    votes: Dict[str, int] = {}
    for d in plan["days"]:
        for s in ((getattr(E, "verses", {}) or {}).get(d.get("verse")) or {}).get("situations") or ():
            if s in POOL:
                votes[s] = votes.get(s, 0) + 1
    return max(sorted(votes), key=lambda s: votes[s]) if votes else None


def journey_week(plan: dict, E, kids: bool = False) -> dict:
    """The plan reshaped into the user's week (JOURNEY_WEEK). The same for everyone given this plan (and, with kids,
    for every parent), so /day rebuilds exactly what /day1 showed.

    Two stories from the plan's situation, each from a different person: Day 3's "mirror" (most about the situation,
    told up to its moment) and Day 7's "turn" (the plan's own closing story if it was written with one, else the
    strongest of the situation's first few). The verse days keep their reviewed words, in the plan's order: the first
    "see", the first "why", then two "steady" and one "act". A situation with one usable story gets a verse on Day 3.
    Written plans with their own audio (authored) and safety plans are served as written."""
    if plan.get("source") == "authored" or (plan.get("profile") or {}).get("safety"):
        return plan
    key = (plan["slug"], kids)
    if key in JOURNEY:
        return JOURNEY[key]
    sid = plan_situation(plan, E)
    # a story told around one of the week's own verses would only repeat it: its prasang is passed over
    week_prasangs = {((getattr(E, "verses", {}) or {}).get(d.get("verse")) or {}).get("prasang_id") for d in plan["days"]} - {None}
    pool = [k for k in POOL.get(sid, {}).get("stories", []) if story_usable(E, k, sid, kids)
            and E.stories[k].get("library_prasang_id") not in week_prasangs] if sid else []
    own_day = next((d for d in reversed(plan["days"]) if d.get("story")), None) if plan.get("source") != "situation" else None
    person_of = lambda st: ((E.stories.get(st.get("id")) or {}).get("protagonist") or st.get("title") or st.get("id") or "").lower()
    if own_day:
        turn = own_day["story"]
    elif pool:
        k = min(pool[:TURN_FROM], key=lambda k: (-(E.stories[k].get("strength") or 0), pool.index(k)))
        turn = {"id": k}
    else:
        turn = None
    mirror = next(({"id": k} for k in pool if turn is None or (k != turn.get("id") and person_of({"id": k}) != person_of(turn))), None)
    if turn is None and mirror is not None:
        turn, mirror = mirror, None
    verses = [d for d in plan["days"] if d.get("verse") and not d.get("story")]
    used: List[int] = []
    def take(job: str) -> Optional[dict]:
        i = next((i for i, d in enumerate(verses) if i not in used and d["job"] == job), None)
        if i is None:  # no verse written for that job: the next unused one, in the plan's order
            i = next((i for i in range(len(verses)) if i not in used), None)
        if i is None:
            return None
        used.append(i)
        return verses[i]
    days = []
    stories = [i for i, j in enumerate(JOURNEY_WEEK) if j == "story"]
    for i, job in enumerate(JOURNEY_WEEK):
        if job == "story":
            role = "turn" if i == stories[-1] else "mirror"
            st = turn if role == "turn" else mirror
            if st:
                base = own_day if role == "turn" and own_day else {}
                days.append({**{k: v for k, v in base.items() if k not in ("verse", "day")}, "job": "story", "story_role": role, "story": st})
            else:
                d = take("steady")
                if d:
                    days.append(dict(d))
            continue
        d = take(job)
        if d:
            days.append(dict(d))
    days = [{**d, "day": n} for n, d in enumerate(days, 1)]
    if not days or days[0].get("story"):
        return plan
    week = {**plan, "days": days, "arc": None, "week": "journey"}  # the arc was written for the plan's own order
    JOURNEY[key] = week
    return week
