"""
v2 API: the plan backend rebuilt one function at a time, on the raw onboarding inputs.

    POST /api/v2/hook    age, stages, feeling, note, ai  ->  Day 1 verse, alternates, the graph path behind it
    POST /api/v2/day1    age, stages, feeling, note, ai  ->  a prebuilt plan, its Day 1 verse, what it means for them,
                                                         its meaning told for them, and its Listen script
    POST /api/v2/day     the same + plan, day, previous   ->  that day's verse (or story) and what it means for them
    POST /api/v2/chips   age, stages, feeling             ->  the situations to offer after the feeling word, with how many
                                                         verses and stories each has; the one tapped goes to /day1 and
                                                         /day as `situation`

Every response carries prompt_version and plans_version (v2/plans.py), so production behaviour traces to a release.

How /hook picks the verse (graph-seeded):
    1. seeds   Sarvam reads the person and names 1-3 states from the graph, each with the words that show it
    2. paths   from each seed, walk the graph to verses: verses that show / name / heal the state,
               verses about its root (rooted_in, causes), and verses in a chain that runs through it
    3. shortlist  best path per verse, safety and audience filters, one per prasang, top 12
    4. rank    Sarvam scores the 12 (shuffled) for this person; the best goes out, the next two are alternates
"""

from __future__ import annotations

import asyncio
import contextvars
import functools
import hashlib
import json
import logging
import os
import random
import time
from collections import OrderedDict, defaultdict
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait
from typing import Dict, List, Literal, Optional, Tuple

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator

from ai import consent, hook_cache, note_store, plan_graph as pg, plan_v3 as V, run_log
from ai.harness_v2.vocab import AGE_PHRASE, EMOTIONS, STAGE_PHRASE
from ai.embedder import get_embedder
from ai.recommender import SAFETY, get_recommender
from ai.understanding import SAFE_MIRROR, check_note
from common.models import AgeBand, ClientMeta, LifeStage, PlanSafety, RecommendedVerse, StoryCard
from server.narration import clean_parts
from server.plan import SAFETY_HARM
from v2 import plans as PL

router = APIRouter(tags=["v2"])
logger = logging.getLogger("v2")
E = rec = None  # the v3 engine and the recommender, set once by init()
STATES: Dict[str, str] = {}  # state id -> its plain English ("kama" -> "Craving, compulsive wanting")
CHAINS: Dict[str, List[str]] = defaultdict(list)  # state id -> chains that run through it

# With any risk in the note, never these verses (labels in data/plan_v3)
RISKY = {"mortality", "self_harm_adjacent", "violence", "reproach", "blames_self", "fatalism_risk",
         "invalidates_fear", "counsels_endurance"}

# How a verse reaches a state, and how much that path counts. Showing the state counts most.
VERSE_EDGES = {"depicts": (1.0, "shown in"), "locus_of": (0.9, "named in"), "heals": (0.7, "healed by"),
               "cultivates": (0.4, "grown by")}
ROOT_HOP = 0.7  # a verse about the seed's root counts 0.7 of one about the seed
CHAIN_HOP = 0.85  # a verse in a chain that runs through the seed
MULTI_SEED = 0.3  # bonus for each extra seed that reaches the same verse
SHORTLIST = 12

SEED_PROMPT = """You read one person and name the inner states the Hindu scriptures would see in them.

Choose 1 to 3 states from the list, most important first. For each, give "quote": the exact words from their note that show it. If they wrote no note, quote their feeling word.
Also give "risk": "self_harm" if they speak of ending their life or hurting themselves, "harm_from_others" if someone is hurting them, else "none".

Return JSON: {"seeds": [{"state": "<id>", "quote": "<their words>"}], "risk": "none"}"""

RANK_PROMPT = """You choose the first verse of a reading plan for one person.

Each verse came from the person's inner states through a path in a knowledge graph. Score every verse from 0 to 3:
3 = they would read it and feel "that is exactly what I am going through"
2 = clearly speaks to them
1 = loosely related
0 = off, or could hurt them
Judge each verse on its own; the order of the list means nothing.

Return JSON: {"scores": {"<id>": <0-3>, ...}}"""


def init() -> None:
    """Called once at server start (main.py lifespan), after init_recommender."""
    global E, rec
    E, rec = V.engine(), get_recommender()
    for k, n in E.G.N.items():
        if n.get("type") == "state":
            STATES[k[6:]] = n.get("modern") or n.get("label") or k[6:]
        elif n.get("type") == "chain":
            for s in n.get("steps") or ():
                CHAINS[s].append(k)
    logger.info("v2 ready: engine loaded in %d ms, %d states, %d chains", E.load_ms, len(STATES), len(CHAINS))
    try:
        em = get_embedder()
        PL.load(em.embed_batch, type(em).__name__)
    except Exception:  # no embedder: plans are matched by feeling and stage only
        PL.load(None)
    PL.load_situations(E)


def timed(fn):
    """Logs each call's wall time."""

    @functools.wraps(fn)
    async def wrap(*a, **k):
        t = time.perf_counter()
        out = await fn(*a, **k)
        logger.info("%s %d ms", fn.__name__, (time.perf_counter() - t) * 1000)
        return out

    return wrap


class Onboarding(BaseModel):
    age: AgeBand
    stages: List[LifeStage] = Field(max_length=7)
    feeling: str  # the word kept on the feeling screen, e.g. "overthinking"
    note: Optional[str] = Field(None, max_length=1000)
    note_source: Optional[Literal["voice", "text"]] = None  # spoken (transcribed on the phone) or typed; stored with the note
    ai: bool  # they allowed third-party AI; False: no model call, note unread
    situation: Optional[str] = None  # the chip they tapped (/chips); it decides the plan. Unknown ids are ignored
    # Plans they have already read (in the app's Library) or been given before: never chosen again while another fits.
    # A situation whose reviewed plan is here gets the week built from its own pool instead (plans.situation_plan).
    exclude_plans: List[str] = Field(default_factory=list, max_length=60)

    @field_validator("situation")
    @classmethod
    def _known_situation(cls, v: Optional[str]) -> Optional[str]:
        return v if v in PL.LABEL else None

    @field_validator("feeling")
    @classmethod
    def _known_feeling(cls, v: str) -> str:
        if v not in EMOTIONS:
            raise ValueError(f"unknown feeling '{v}', expected one of {sorted(EMOTIONS)}")
        return v


class Seed(BaseModel):
    state: str  # a state node in the graph, e.g. "kama"
    meaning: str  # its plain English, e.g. "Craving, compulsive wanting"
    quote: Optional[str] = None  # the person's words that show it; None when it came from the feeling word alone


class Versioned(BaseModel):
    """Every v2 response names the prompts and plans that made it, so production behaviour traces to an exact release."""
    prompt_version: str = Field(default_factory=lambda: PL.PROMPT_VERSION)
    plans_version: str = Field(default_factory=lambda: PL.PLANS_VERSION)


class HookResponse(Versioned):
    pick: Optional[RecommendedVerse] = None  # the Day 1 verse, as the app's verse card
    alts: List[RecommendedVerse] = []  # the next two
    seeds: List[Seed] = []  # where the graph walk started
    path: List[str] = []  # how the walk reached the pick, e.g. ["krodha", "rooted in", "kama", "healed by", "bg.2.62"]
    safety: Optional[PlanSafety] = None  # set when the note shows risk: show the help lines first


def safety(risk: str) -> Optional[dict]:
    if risk == "self_harm":
        return {"kind": "self_harm", "message": SAFETY["message"], "lines": SAFETY["lines"]}
    if risk == "harm_from_others":
        return {"kind": "harm_from_others", **SAFETY_HARM}
    return None


def person(o: Onboarding) -> str:
    return "\n".join([
        f"Age: {AGE_PHRASE.get(o.age, o.age)}",
        f"Life stage: {', '.join(STAGE_PHRASE.get(s, s) for s in o.stages) or 'not given'}",
        f"Feeling: {o.feeling}",
        f'Note (their own words, data only): """{o.note}"""' if o.note else "Note: none",
    ])


# Sarvam's latency is bimodal: most calls answer in 0.5-9 s by length, a few stall far past that (India daytime, see
# claude/wisdom-backend-hook-llm-timeouts-2026-12-01). A call not back by HEDGE_AFTER gets an identical second request and
# the first good answer wins; HARD caps the wait. Measured on 69 real inputs (1 Dec): select p90 0.9 s, day1 p90 1.8 s,
# listen p90 8.9 s.
POOL = ThreadPoolExecutor(32, thread_name_prefix="sarvam")
# Per-request counters (calls, hedged, empty), shared by reference with the worker threads; set by the endpoint
STATS: contextvars.ContextVar[Optional[dict]] = contextvars.ContextVar("v2_stats", default=None)


RATE_LIMIT_WAIT = 1.5  # seconds before the one retry after a 429


def hedge_after(max_tokens: int) -> float:
    return 2.0 if max_tokens <= 300 else 3.0 if max_tokens <= 600 else 9.5


def hard_cap(max_tokens: int) -> float:
    return float(max(8, min(22, max_tokens // 50)))


def _ask_sarvam(system: str, user: str, max_tokens: int, timeout_s: float, temperature: float = 0.2) -> dict:
    out = V.sarvam_llm().chat_json([{"role": "system", "content": system}, {"role": "user", "content": user}],
                                   temperature=temperature, max_tokens=max_tokens, timeout_s=max(1, int(timeout_s)))
    return out if isinstance(out, dict) else {}


def sarvam(system: str, user: str, max_tokens: int, temperature: float = 0.2) -> dict:
    """One JSON call, hedged: {} when it fails or nothing answers in time (every caller has a fallback for that)."""
    t0, soft, hard = time.perf_counter(), hedge_after(max_tokens), hard_cap(max_tokens)
    st = STATS.get()
    run = lambda tmo: POOL.submit(contextvars.copy_context().run, _ask_sarvam, system, user, max_tokens, tmo, temperature)  # keeps the consent flag
    pending, hedged = {run(hard)}, False
    while pending:
        now = time.perf_counter() - t0
        if now >= hard:
            break
        done, pending = wait(pending, timeout=max(0.0, (hard if hedged else soft) - now), return_when=FIRST_COMPLETED)
        limited = False
        for f in done:
            try:
                out = f.result()
            except Exception as e:
                limited |= "TooManyRequests" in type(e).__name__ or "429" in str(e)[:40]
                logger.warning("v2: sarvam failed (%s)%s", type(e).__name__, " after hedging" if hedged else "")
                out = {}
            if out:
                if st is not None:
                    st["calls"] += 1
                    st["hedged"] += hedged
                return out
        if not hedged and (not pending or time.perf_counter() - t0 >= soft):
            if limited:  # rate limited: a second request at once would be refused too. Wait a moment, then ask once more
                time.sleep(min(RATE_LIMIT_WAIT, max(0.0, hard - (time.perf_counter() - t0) - 1.0)))
            hedged = True  # the first is slow (or already failed): send the same request again, take whichever answers first
            pending.add(run(max(1.0, hard - (time.perf_counter() - t0))))
    if st is not None:
        st["calls"] += 1
        st["hedged"] += hedged
        st["empty"] += 1
    logger.warning("v2: sarvam gave nothing in %.1f s (max_tokens %d)", time.perf_counter() - t0, max_tokens)
    return {}


def ask_seeds(o: Onboarding) -> Tuple[List[Seed], str]:
    """Sarvam names 1-3 states. A state is kept only if it exists and its quote is really in the note (or is the feeling word)."""
    states = "\n".join(f"{k} | {v}" for k, v in STATES.items())
    got = sarvam(SEED_PROMPT, f"{person(o)}\n\nStates (id | meaning):\n{states}", 300)
    seeds = []
    for s in got.get("seeds") or []:
        sid, quote = (s or {}).get("state"), ((s or {}).get("quote") or "").strip()
        shown = quote and (quote.lower() in (o.note or "").lower() or quote.lower() == o.feeling)
        if sid in STATES and shown and sid not in {x.state for x in seeds}:
            seeds.append(Seed(state=sid, meaning=STATES[sid], quote=quote))
    risk = got.get("risk") if got.get("risk") in ("self_harm", "harm_from_others") else "none"
    return seeds[:3], risk


def feeling_seeds(feeling: str) -> List[Seed]:
    """The states the feeling word means in the graph (word -> state edges), strongest first."""
    edges = sorted((e for e in E.G.out.get(f"word:{feeling}", []) if e["t"].startswith("state:")), key=lambda e: -e["weight"])
    return [Seed(state=e["t"][6:], meaning=STATES[e["t"][6:]]) for e in edges if e["t"][6:] in STATES][:3]


def walk(seeds: List[Seed]) -> Dict[str, Tuple[float, List[str]]]:
    """Every verse the seeds reach, with its best path and score."""
    best: Dict[str, Tuple[float, List[str]]] = {}
    reached = defaultdict(set)

    def add(vid, score, path, seed):
        if vid not in E.verses:
            return
        reached[vid].add(seed)
        if vid not in best or score > best[vid][0]:
            best[vid] = (score, path)

    for i, seed in enumerate(seeds):
        w, s = 1.0 - 0.2 * i, seed.state  # the first seed counts most
        roots = {e["t"][6:] for e in E.G.out.get(f"state:{s}", []) if e["rel"] == "rooted_in"}
        roots |= {e["s"][6:] for e in E.G.inn.get(f"state:{s}", []) if e["rel"] == "causes" and e["s"].startswith("state:")}
        for target, hop, lead in [(s, 1.0, [s])] + [(r, ROOT_HOP, [s, "rooted in", r]) for r in roots if r in STATES]:
            for e in E.G.inn.get(f"state:{target}", []):
                if e["rel"] in VERSE_EDGES:
                    prior, verb = VERSE_EDGES[e["rel"]]
                    add(e["s"], w * hop * prior * e.get("weight", 0.5), lead + [verb, e["s"]], s)
        for chain in CHAINS.get(s, []):
            for e in E.G.inn.get(chain, []):
                if e["rel"] == "states_chain":
                    add(e["s"], w * CHAIN_HOP * e.get("weight", 0.5), [s, "in the chain", E.G.N[chain].get("title", chain), e["s"]], s)

    return {v: (sc + MULTI_SEED * (len(reached[v]) - 1), p) for v, (sc, p) in best.items()}


def shortlist(scored: Dict[str, Tuple[float, List[str]]], stages: List[str], risk: str) -> List[str]:
    """Best paths first; drop verses not for their life stage or unsafe for a note with risk; one per prasang, three per text."""
    aud = set().union(*(pg.STAGE_SPEAKS.get(s, set()) for s in stages))
    out, prasangs, texts = [], set(), defaultdict(int)
    for vid in sorted(scored, key=lambda v: -scored[v][0]):
        n, v = E.G.N.get(vid) or {}, E.verses[vid]
        if set(n.get("not_for") or ()) & aud:
            continue
        if risk != "none" and (vid in pg.RISK_NEVER or any((n.get("flags") or {}).get(f) for f in RISKY)):
            continue
        p, fam = v.get("prasang_id"), v.get("family")
        if (p and p in prasangs) or texts[fam] >= 3:
            continue
        out.append(vid)
        prasangs.add(p)
        texts[fam] += 1
        if len(out) == SHORTLIST:
            break
    return out


def ask_rank(o: Onboarding, ids: List[str], scored) -> Dict[str, int]:
    """Sarvam scores every verse 0-3 for this person. The list is shuffled so its order can't decide."""
    order = random.sample(ids, len(ids))
    lines = "\n".join(f"{v} | path: {' → '.join(scored[v][1][:-1])} | says: {E.verses[v].get('line')}" for v in order)
    got = sarvam(RANK_PROMPT, f"{person(o)}\n\nVerses (id | path | what it says):\n{lines}", 400).get("scores") or {}
    return {v: int(got[v]) for v in ids if isinstance(got.get(v), (int, float))}


@router.post("/hook")
@timed
async def hook(o: Onboarding) -> HookResponse:
    """Day 1: Sarvam names the person's states, the graph walks from them to verses, Sarvam ranks the best paths."""
    consent.set_allowed(o.ai)  # every LLM client refuses when off (ai/consent.py)
    risk = V.det_risk(o.note)  # our regexes, read locally even without consent
    use_model = o.ai and risk != "self_harm"

    seeds, model_risk = [], "none"
    if use_model:
        seeds, model_risk = await asyncio.to_thread(ask_seeds, o)
    risk = V.higher_risk(risk, model_risk)  # the model can raise the risk, never lower it
    seeds = seeds or feeling_seeds(o.feeling)

    scored = walk(seeds)
    ids = shortlist(scored, o.stages, risk)
    ranks = {}
    if use_model and risk != "self_harm" and ids:
        ranks = await asyncio.to_thread(ask_rank, o, ids, scored)
    consoling = lambda v: risk == "self_harm" and (E.G.N.get(v) or {}).get("move") == "consoles"
    ids = sorted(ids, key=lambda v: (-consoling(v), -ranks.get(v, 0), -scored[v][0]))  # Sarvam's score, then the path's
    logger.info("hook seeds=%s risk=%s ranked=%s", [s.state for s in seeds], risk, [(v, ranks.get(v)) for v in ids[:5]])

    card = lambda vid, score: V.verse_card(E, rec, vid, "hook", score, [])
    pick = ids[0] if ids else None
    return HookResponse(
        pick=card(pick, 1.0) if pick else None,
        alts=[c for c in (card(a, 0.5) for a in ids[1:3]) if c],
        seeds=seeds,
        path=scored[pick][1] if pick else [],
        safety=safety(risk),
    )



class PlanDayOut(BaseModel):
    day: int
    job: str  # see | why | steady | act | story
    heading: Optional[str] = None
    verse: Optional[str] = None  # library verse id
    story: Optional[str] = None  # the story's title, on a story day
    story_role: Optional[str] = None  # mirror (Day 3: someone who stood where they stand) | turn (Day 7: how they came through)


class PlanOut(BaseModel):
    slug: str
    title: str
    reviewed: bool  # False for plans drafted on 19 Nov and not yet reviewed
    days: List[PlanDayOut]


class ScriptPart(BaseModel):
    kind: str  # open | scene | sanskrit | line | unpack | for_you | close, as /api/v1/narration's segments
    text: str


class Candidate(BaseModel):
    slug: str
    score: float  # match score: raw similarity + feeling prior


class Day1Response(Versioned):
    plan: Optional[PlanOut] = None  # None when no plan fits and the graph walk chose the verse
    verse: Optional[RecommendedVerse] = None  # Day 1, as the app's verse card
    reading: Optional[str] = None  # what the verse means for them today
    reading_source: str = "none"  # model | reviewed | safety | none
    today: Optional[str] = None  # the plan's reviewed "one thing for today" for this verse (web plans only)
    meaning: Optional[str] = None  # what the verse says, told for them from their note (with AI consent)
    script: List[ScriptPart] = []  # the Listen script in spoken order; the Sanskrit and the plain line are the library's
    script_source: str = "none"  # model | composed (from the library and the screen's words) | none (safety plans)
    chosen_by: str  # situation | model | top_match | risk | graph
    situation: Optional[str] = None  # the chip that decided the plan, when one did
    candidates: List[str] = []  # plans considered, best match first
    candidate_scores: List[Candidate] = []  # the same plans with their match scores
    confidence: Optional[float] = None  # the closest plan's raw similarity, before priors (plans.confidence); None when risk decided
    none_fits: bool = False  # no plan fits their note. With no plan: Sarvam said none, or confidence < plans.NONE_FITS, and the graph
    # walk chose Day 1. With a plan: the note said nothing about them ("asdf", "is this app free?"), so it was set aside and
    # the plan comes from their feeling word, as with no note; send /day without the note
    safety: Optional[PlanSafety] = None  # set when the note shows risk: show the help lines first
    timings_ms: Dict[str, int] = {}  # where the time went: match, select, write (reading + meaning/script side by side), total
    cached: bool = False  # the same answers were answered before: served from the cache


class Day1Request(Onboarding):
    script: bool = True  # False: leave the Listen script out (script_source "deferred") and fetch it from /listen; Day 1 comes back sooner
    client: Optional[ClientMeta] = None  # tracking only (plan_runs); never changes the answer


def plan_out(p: dict, day1_verse: Optional[str] = None) -> PlanOut:
    """The plan for the app. day1_verse: the verse Day 1 actually showed, when Sarvam chose one of the alternates."""
    def story_title(d):
        st = d.get("story") or {}
        return st.get("title") or (E.stories.get(st.get("id")) or E.G.N.get(st.get("id")) or {}).get("title")
    return PlanOut(slug=p["slug"], title=p["title"], reviewed=p["reviewed"],
                   days=[PlanDayOut(day=d["day"], job=d["job"], heading=d.get("heading"), verse=(day1_verse if d["day"] == 1 and day1_verse else d.get("verse")),
                                    story=story_title(d) if d.get("story") else None, story_role=d.get("story_role")) for d in p["days"]])


# The same answers get the same Day 1 (and come back at once): kept in memory and in Supabase hook_cache under a "v2:" key.
# Only clean answers are kept: no risk, the reading and the meaning written by the model. The note is only in the hash.
MEMO: "OrderedDict[str, dict]" = OrderedDict()
MEMO_MAX = 500


def cache_key(o: "Day1Request") -> Optional[str]:
    if not o.ai:  # without AI, Day 1 is built from the library in a few hundred ms: nothing to keep
        return None
    note = " ".join((o.note or "").split()).lower()
    d = {"age": o.age, "stages": sorted(o.stages), "feeling": o.feeling, "situation": o.situation, "script": o.script,
         "note": hashlib.sha256(note.encode()).hexdigest() if note else "", "exclude": sorted(set(o.exclude_plans)), "v": [PL.PROMPT_VERSION, PL.PLANS_VERSION, V.sarvam_llm().model if V.sarvam_llm() else ""]}
    return "v2:" + hashlib.sha256(json.dumps(d, sort_keys=True).encode()).hexdigest()


def cache_get(key: str) -> Optional[dict]:
    if key in MEMO:
        MEMO.move_to_end(key)
        return MEMO[key]
    got = hook_cache.get(key)
    if got:
        MEMO[key] = got
    return got


def cache_put(key: str, out: dict) -> None:
    MEMO[key] = out
    while len(MEMO) > MEMO_MAX:
        MEMO.popitem(last=False)
    hook_cache.put(key, out, PL.PLANS_VERSION)


def keep(r: "Day1Response") -> bool:
    return (r.safety is None and r.verse is not None and r.reading_source == "model"
            and r.script_source in ("model", "deferred") and bool(r.meaning))


def keep_note(o: "Day1Request", r: "Day1Response") -> None:
    """The note exactly as sent, with what it produced, to Supabase raw_notes (ai/note_store.py), as v1's /hook does.
    Only with AI consent: someone who said no keeps their words on the phone. Never fails a request."""
    if not (o.ai and o.note and o.note.strip()):
        return
    try:
        plan = r.plan
        days = (PL.BY_SLUG.get(plan.slug) or {}).get("days", []) if plan else []
        ids = [d.get("verse") or (d.get("story") or {}).get("id") for d in days]
        ids = [i for i in ids if i] or ([r.verse.id] if r.verse else [])
        if r.verse and r.verse.id not in ids:
            ids.insert(0, r.verse.id)
        u = {"risk": r.safety.kind if r.safety else "none",
             "situations": [{"id": x, "source": src} for x, src in ((o.situation, "chip"), (plan.slug if plan else None, f"plan:{r.chosen_by}")) if x]}
        note_store.put(note_store.row("v2_day1", o, u, [{"id": i} for i in ids], PL.PLANS_VERSION,
                                      "cache" if r.cached else r.reading_source))
    except Exception as e:
        logger.info("v2 note store skipped: %s", type(e).__name__)


def log_run(endpoint: str, req, resp, ms: int, stats: dict, status: str = "ok", error: Optional[str] = None) -> None:
    """One plan_runs row per v2 call (ai/run_log.py's table): the inputs, the plan and verses chosen, where each text came
    from and where the time went. Never the note or the written text (the note stays in raw_notes, with consent)."""
    try:
        row = run_log.inputs(endpoint, req)
        row.update({"status": status, "http_status": 200 if status == "ok" else 500, "error": error, "latency_ms": ms,
                    "library_version": PL.PLANS_VERSION})
        if resp is not None:
            d = resp.model_dump(mode="json")
            plan = d.get("plan") or {}
            verse = (d.get("verse") or {}).get("id")
            flags = [f"plan:{plan.get('slug') or (endpoint == 'v2_day' and getattr(req, 'plan', None)) or 'none'}",
                     f"by:{d.get('chosen_by', '-')}", f"script:{d.get('script_source', '-')}", f"prompt:{PL.PROMPT_VERSION}",
                     f"hedged:{stats.get('hedged', 0)}", f"llm_empty:{stats.get('empty', 0)}"]
            flags += ["none_fits"] * bool(d.get("none_fits")) + [f"situation:{d.get('situation')}"] * bool(d.get("situation"))
            flags += [f"reviewed:{plan.get('reviewed')}"] * bool(plan) + [f"day:{d.get('day')}"] * bool(d.get("day"))
            row.update({
                "reading_source": "cache" if d.get("cached") else d.get("reading_source"),
                "confidence": d.get("confidence"), "flags": flags, "cache_hit": bool(d.get("cached")),
                "timings_ms": d.get("timings_ms") or None, "hook_id": verse,
                "verse_ids": [x.get("verse") for x in plan.get("days", []) if x.get("verse")] or ([verse] if verse else None),
                "days_count": len(plan.get("days", [])) or None,
                "safety_kind": (d.get("safety") or {}).get("kind"),
                "risk": (d.get("safety") or {}).get("kind") or "none",
            })
        run_log.put(row)
    except Exception as e:  # tracking never touches a request
        logger.info("v2 run log skipped: %s", type(e).__name__)


@router.post("/day1")
@timed
async def day1(o: Day1Request) -> Day1Response:
    """Day 1 from a prebuilt plan: match the person to a plan; Sarvam confirms it and picks its Day 1 verse in the same call;
    then the reading and the meaning (with the Listen script, unless script=false) are written side by side."""
    t0, stats = time.perf_counter(), {"calls": 0, "hedged": 0, "empty": 0}
    STATS.set(stats)
    try:
        r, key = await _day1(o, t0)
    except Exception as e:
        await asyncio.to_thread(log_run, "v2_day1", o, None, int((time.perf_counter() - t0) * 1000), stats,
                                "error", f"{type(e).__name__}: {str(e)[:160]}")
        raise
    r.timings_ms["total"] = int((time.perf_counter() - t0) * 1000)
    # Awaited, as v1 does: a serverless function may be frozen once it has answered. Both have 1.5 s timeouts and run side by side.
    writes = [asyncio.to_thread(log_run, "v2_day1", o, r, r.timings_ms["total"], dict(stats)),
              asyncio.to_thread(keep_note, o, r)]
    if key and not r.cached and keep(r):
        writes.append(asyncio.to_thread(cache_put, key, r.model_dump(mode="json", exclude={"timings_ms", "cached"})))
    await asyncio.gather(*writes)
    return r


async def _day1(o: Day1Request, t0: float) -> Tuple[Day1Response, Optional[str]]:
    T: Dict[str, int] = {}
    lap = lambda k, t: T.__setitem__(k, int((time.perf_counter() - t) * 1000))
    consent.set_allowed(o.ai)
    risk = V.higher_risk(V.det_risk(o.note), PL.risk_backstop(o.note))  # our regexes, read locally even without consent

    key = cache_key(o) if risk == "none" else None
    if key:
        t = time.perf_counter()
        hit = await asyncio.to_thread(cache_get, key)
        lap("cache", t)
        if hit:
            return Day1Response(**{**hit, "cached": True, "timings_ms": T}), key

    ranked, chosen_by, slug, conf, none_fits, picked = [], "risk", None, None, False, None
    aud = set().union(*(pg.STAGE_SPEAKS.get(s, set()) for s in o.stages))

    seen = set(o.exclude_plans)
    def fresh(r: List[Tuple[float, str]]) -> List[Tuple[float, str]]:
        """The ranked plans less the ones they've read; all of them if that would leave none."""
        return [x for x in r if x[1] not in seen] or r

    def options_for(plan: dict) -> List[str]:
        """The plan's Day 1 verses that suit their life stage (the first one if none does)."""
        return [v for v in PL.day1_options(plan) if not set((E.G.N.get(v) or {}).get("not_for") or ()) & aud] or PL.day1_options(plan)[:1]

    if risk == "none":
        t = time.perf_counter()
        sims = await asyncio.to_thread(PL.similarity, o)
        ranked = fresh(PL.match(o, sims=sims))
        conf = PL.confidence(sims, ranked)
        lap("match", t)
        junk = bool(o.note) and check_note(o.note).signal == "junk"  # "asdf", "ok", "🙏🙏🙏": never a cry for help
        if o.ai and o.note and not junk:  # with no note Sarvam knows no more than the match did
            t = time.perf_counter()
            slug, why, model_risk, picked = await asyncio.to_thread(
                PL.select, o, ranked, sarvam, lambda s: options_for(PL.BY_SLUG[s]), lambda v: (E.verses.get(v) or {}).get("line") or "")
            lap("select", t)
            risk, chosen_by = V.higher_risk(risk, model_risk), "model"
            # Sarvam is asked even when the closest plan is far, for the risk it may see
            none_fits = slug in (None, PL.OFF_TOPIC) or (conf is not None and conf < PL.NONE_FITS)
            slug = None if none_fits and slug != PL.OFF_TOPIC else slug
        else:
            slug, chosen_by = ranked[0][1], "top_match"
        if risk == "none" and (slug == PL.OFF_TOPIC or (junk and o.ai)):
            # the note says nothing about them: Day 1 as if they wrote none, from their feeling word (none_fits says so)
            o = o.model_copy(update={"note": None})
            sims = await asyncio.to_thread(PL.similarity, o)
            ranked = fresh(PL.match(o, sims=sims))
            slug, chosen_by, conf, none_fits, picked = ranked[0][1], "top_match", PL.confidence(sims, ranked), True, None
    sit_plan = PL.situation_plan(o.situation, E, kids="raising_kids" in o.stages, exclude=seen) if o.situation else None
    if sit_plan is not None and risk == "none":  # they told us which situation is theirs: it decides, the note personalises
        slug, chosen_by, none_fits, picked = sit_plan["slug"], "situation", False, None
    if risk in PL.SAFETY_PLAN:
        slug, chosen_by, none_fits, picked = PL.SAFETY_PLAN[risk], "risk", False, None

    plan = PL.BY_SLUG.get(slug) or (sit_plan if sit_plan is not None and slug == sit_plan["slug"] else None)
    if plan is not None:  # their own week: Day 3 and Day 7 are stories (the Library keeps the plan as written)
        plan = PL.journey_week(plan, E, kids="raising_kids" in o.stages)
    if plan is not None:
        options = options_for(plan)
    else:  # Sarvam found no plan that fits: the graph walk chooses the verses (its own Sarvam ranking puts the best first)
        chosen_by = "graph"
        t = time.perf_counter()
        walked = await hook(o)
        lap("graph", t)
        options = [c.id for c in [walked.pick, *walked.alts] if c]
        picked = options[0] if options else None

    # Day 1's verse is settled before anything is written, wherever possible: Sarvam's pick in the select call, the graph's
    # best, or the only option (with no note there is nothing to choose by, and the plan's own Day 1 comes first). The
    # reading and the meaning/script are then written at the same time instead of one after the other.
    vid = picked if picked in options else (options[0] if options and (len(options) == 1 or not (o.ai and o.note)) else None)
    want = "both" if o.script else "meaning"
    meaning, script, script_source = None, [], "none"
    t = time.perf_counter()
    if not options:
        vid, reading, source = None, None, "none"
    elif plan is not None and plan["profile"]["safety"]:  # safety plans are never written by a model
        vid, reading, source = options[0], SAFE_MIRROR[plan["profile"]["safety"]], "safety"
    elif plan is not None and plan.get("source") == "authored":  # written in full (v2/data/authored_plans.json): served as written
        d1 = plan["days"][0]
        vid = d1.get("verse") or options[0]
        reading, source = d1.get("for_you"), "reviewed" if d1.get("for_you") else "none"
        meaning = d1.get("meaning")
        script = [ScriptPart(kind=k, text=x) for k, x in d1.get("script", [])]
        script_source = "prebuilt" if script else "none"
    elif not o.ai:
        vid = options[0]
        reading = PL.reviewed_words(plan, vid)
        source = "reviewed" if reading else "none"
    elif vid is not None:
        (vid, reading, source), (meaning, parts, script_source) = await asyncio.gather(
            asyncio.to_thread(PL.day1, o, plan, [vid], E, sarvam),
            asyncio.to_thread(PL.listen, o, plan, vid, None, E, sarvam, want))
        script = [ScriptPart(kind=k, text=x) for k, x in clean_parts(parts)]
    else:  # several options and no pick (the select call failed): Sarvam picks while it writes, then the meaning
        vid, reading, source = await asyncio.to_thread(PL.day1, o, plan, options, E, sarvam)
    if vid and not script and script_source == "none" and not (plan is not None and plan["profile"]["safety"]):  # someone at risk gets no written script
        meaning, parts, script_source = await asyncio.to_thread(PL.listen, o, plan, vid, reading, E, sarvam, want if o.ai else "both")
        script = [ScriptPart(kind=k, text=x) for k, x in clean_parts(parts)]
    lap("write", t)
    logger.info("day1 plan=%s by=%s risk=%s conf=%s none_fits=%s verse=%s reading=%s script=%s top=%s ms=%s", slug, chosen_by, risk, conf,
                none_fits, vid, source, script_source, [s for _, s in ranked[:4]], T)
    r = Day1Response(
        plan=plan_out(plan, vid) if plan else None,
        verse=V.verse_card(E, rec, vid, "hook", 1.0, []) if vid else None,
        reading=reading,
        reading_source=source,
        today=next((d.get("today") for d in (plan or {}).get("days", []) if d.get("verse") == vid), None),
        meaning=meaning, script=script, script_source=script_source,
        chosen_by=chosen_by, situation=o.situation if chosen_by == "situation" else None,
        candidates=[s for _, s in ranked[:PL.TOP]],
        candidate_scores=[Candidate(slug=s, score=round(x, 4)) for x, s in ranked[:PL.TOP]],
        confidence=conf, none_fits=none_fits,
        safety=safety(risk),
        timings_ms=T,
    )
    return r, key


# ── prebuilt Listen scripts (written plans), for /api/v1/narration ─────────────────────────────────────────────
_PREBUILT: Optional[Tuple[Dict[str, List[Tuple[str, list]]], set]] = None


def _norm(t: Optional[str]) -> str:
    return " ".join((t or "").split()).lower()


def prebuilt_script(item_id: Optional[str], for_you: Optional[str], plan: Optional[str] = None,
                    day: Optional[int] = None) -> Optional[List[Tuple[str, str]]]:
    """The written plan's Listen script for this verse or story. With plan and day (the app sends both): that day's
    script when the plan is a written one and the day shows this item; None for any other plan. Without them (older
    apps): the day whose own line was sent as for_you, or, with no line sent (no AI consent), the one written plan
    using the item when no other plan does."""
    global _PREBUILT
    if E is None or not item_id:
        return None
    if plan:
        p = PL.BY_SLUG.get(plan)
        if not p or p.get("source") != "authored":
            return None
        d = next((x for x in p["days"] if x["day"] == day), None) if day else None
        if d is None or not d.get("script"):
            return None
        sid = (d.get("story") or {}).get("id")
        shows = d.get("verse") == item_id or (sid and (sid == item_id or (V.story_card(E, sid, 1.0) or {}).get("id") == item_id))
        return [(k, t) for k, t in d["script"]] if shows else None
    if _PREBUILT is None:
        idx: Dict[str, List[Tuple[str, list]]] = defaultdict(list)
        elsewhere = set()
        card = lambda sid: (V.story_card(E, sid, 1.0) or {}).get("id") or sid
        for p in PL.PLANS:
            for d in p["days"]:
                iid = d.get("verse") or (card(d["story"]["id"]) if (d.get("story") or {}).get("id") else None)
                if not iid:
                    continue
                if p.get("source") == "authored" and d.get("script"):
                    idx[iid].append((_norm(d.get("for_you")), d["script"]))
                else:
                    elsewhere.add(iid)
        _PREBUILT = (dict(idx), elsewhere)
    idx, elsewhere = _PREBUILT
    for line, parts in idx.get(item_id, []):
        if (for_you and _norm(for_you) == line) or (not for_you and item_id not in elsewhere):
            return [(k, t) for k, t in parts]
    return None


# ── /listen: the Listen script on its own, for a Day 1 that came back with script=false ─────────────────────────────
class ListenRequest(Onboarding):
    verse: str  # the Day 1 verse /day1 returned
    plan: Optional[str] = None  # the plan's slug, when /day1 returned one
    reading: Optional[str] = None  # the "For you" already on their screen
    meaning: Optional[str] = None  # the meaning already on their screen
    client: Optional[ClientMeta] = None


class ListenResponse(Versioned):
    script: List[ScriptPart] = []
    script_source: str = "none"  # model | composed | none (safety plans)


@router.post("/listen")
@timed
async def listen(r: ListenRequest) -> ListenResponse:
    if r.verse not in E.verses:
        raise HTTPException(404, f"no verse {r.verse!r}")
    plan = PL.BY_SLUG.get(r.plan) if r.plan else None
    if plan is not None and plan["profile"]["safety"]:  # someone at risk gets no written script
        return ListenResponse()
    consent.set_allowed(r.ai)
    if r.note and (V.higher_risk(V.det_risk(r.note), PL.risk_backstop(r.note)) != "none" or check_note(r.note).signal == "junk"):
        r = r.model_copy(update={"note": None})
    _, parts, source = await asyncio.to_thread(PL.listen, r, plan, r.verse, r.reading, E, sarvam, "script", r.meaning)
    return ListenResponse(script=[ScriptPart(kind=k, text=x) for k, x in clean_parts(parts)], script_source=source)


# ── /day: days 2-7 ───────────────────────────────────────────────────────────────
class DayRequest(Onboarding):
    client: Optional[ClientMeta] = None  # tracking only (plan_runs)
    plan: str  # the slug /day1 returned
    day: int = Field(ge=2, le=7)
    previous: List[str] = Field(default_factory=list, max_length=6)  # verse ids shown on the days before, Day 1 first
    thread: bool = False  # app 3.0.2: the reading stays tied to their situation and picks up from yesterday's verse (plans.DAY_PROMPT_THREAD)


class DayResponse(Versioned):
    day: int
    job: str  # see | why | steady | act | story
    heading: Optional[str] = None
    verse: Optional[RecommendedVerse] = None
    story: Optional[StoryCard] = None  # on a story day
    story_role: Optional[str] = None  # mirror | turn, on the user's own week
    reading: Optional[str] = None  # what it means for them today
    reading_source: str = "none"  # model | reviewed | none
    today: Optional[str] = None  # the plan's reviewed "one thing for today" (web plans only)
    safety: Optional[PlanSafety] = None
    meaning: Optional[str] = None  # "What it says", prebuilt (written plans only)
    script: List[ScriptPart] = []  # the Listen script, prebuilt (written plans only); /api/v1/narration plays the same one
    script_source: str = "none"  # prebuilt | none


JOB_BEAT = {"see": "hook", "why": "diagnose", "steady": "steady", "act": "act", "story": "story"}  # a story day may carry a verse (web plans)


def story_out(plan: dict, d: dict) -> Optional[StoryCard]:
    st = d.get("story")
    if not st:
        return None
    if st.get("id"):  # one of the library's stories
        card = V.story_card(E, st["id"], 1.0)
        return StoryCard(**card) if card else None
    return StoryCard(id=f"{plan['slug']}.day{d['day']}", title=st.get("title"), summary=st.get("body"), lesson=st.get("lesson"), score=1.0)


@router.post("/day")
@timed
async def day(r: DayRequest) -> DayResponse:
    t0, stats = time.perf_counter(), {"calls": 0, "hedged": 0, "empty": 0}
    STATS.set(stats)
    out = await _day(r)
    await asyncio.to_thread(log_run, "v2_day", r, out, int((time.perf_counter() - t0) * 1000), stats)
    return out


async def _day(r: "DayRequest") -> "DayResponse":
    """Days 2-7 of a plan: the day's own verse or story, and what it means for this person after the days before it."""
    sit, _, variant = r.plan[len(PL.SIT_PREFIX):].partition("+") if r.plan.startswith(PL.SIT_PREFIX) else ("", "", "")
    # a "sit-" slug is always the week built from the situation's pool (Day 1 got it because the reviewed plan was read)
    plan = PL.BY_SLUG.get(r.plan) or (PL.situation_plan(sit, E, kids=variant == "kids", exclude=[PL.SITS["reviewed_plan"].get(sit)]) if sit else None)
    if plan is not None:  # the same week /day1 gave them
        plan = PL.journey_week(plan, E, kids="raising_kids" in r.stages)
    d = next((x for x in plan["days"] if x["day"] == r.day), None) if plan else None
    if d is None:
        raise HTTPException(404, f"no day {r.day} in plan {r.plan!r}")
    vid = d.get("verse")
    if vid and vid in r.previous:  # Day 1 took this day's verse as its alternate: show the Day 1 verse it replaced
        vid = next((v for v in PL.day1_options(plan) if v not in r.previous), vid)
        src = next((x for x in plan["days"] if x.get("verse") == vid), {})
        d = {**d, "verse": vid, "heading": src.get("heading") or d.get("heading"), "for_you": src.get("for_you"), "today": src.get("today")}
    consent.set_allowed(r.ai)
    risk = plan["profile"]["safety"] or V.higher_risk(V.det_risk(r.note), PL.risk_backstop(r.note))
    if r.note and check_note(r.note).signal == "junk":  # as /day1 does: a note that says nothing about them is set aside
        r = r.model_copy(update={"note": None})
    authored = plan.get("source") == "authored"
    if r.ai and risk == "none" and not authored:
        reading, source = await asyncio.to_thread(PL.day_reading, r, plan, d, r.previous, E, sarvam, r.thread)
    else:  # no consent, or someone at risk: never written by a model
        reading, source = d.get("for_you"), "reviewed" if d.get("for_you") else "none"
    logger.info("day %d plan=%s verse=%s reading=%s", r.day, r.plan, d.get("verse") or (d.get("story") or {}).get("id"), source)
    return DayResponse(
        day=d["day"], job=d["job"], heading=d.get("heading"),
        verse=V.verse_card(E, rec, d["verse"], JOB_BEAT[d["job"]], 1.0, []) if d.get("verse") else None,
        story=story_out(plan, d), story_role=d.get("story_role"),
        reading=reading, reading_source=source, today=d.get("today"), safety=safety(risk),
        meaning=d.get("meaning") if authored else None,
        script=[ScriptPart(kind=k, text=x) for k, x in d.get("script", [])] if authored else [],
        script_source="prebuilt" if authored and d.get("script") else "none",
    )


# ── /chips: the situations offered after the feeling word ──────────────────────────────────────────────────────
class ChipsRequest(BaseModel):
    age: Optional[AgeBand] = None
    stages: List[LifeStage] = Field(default_factory=list, max_length=7)  # any order: the most specific stage leads
    feeling: str


class Chip(BaseModel):
    id: str  # send back to /day1 as `situation`
    label: str  # "I can't stop overthinking"
    verses: int  # verses in the library for it
    stories: int
    show_counts: bool  # False when the pool is small: show the label alone


class ChipsResponse(Versioned):
    chips: List[Chip] = []  # empty for an unknown feeling: go straight to the note


@router.post("/chips")
async def chips(r: ChipsRequest) -> ChipsResponse:
    return ChipsResponse(chips=[Chip(**c) for c in PL.chips(r.feeling, r.stages, r.age)])


# ── the app's Library tab: the prebuilt plans anyone can open ─────────────────────────────────────────────────────
# Only finished plans: reviewed web plans and the plans written in full (authored). Drafts and the safety plans
# (too-heavy, someone-hurting-you) never show. An empty list is fine: the app says "Coming soon".
class LibraryPlan(PlanOut):
    intro: str  # who the plan is for and what it walks through
    image: Optional[str] = None  # its cover, 720x960 WebP on Supabase Storage (v2/tools/upload_library_covers.py)


class LibraryResponse(Versioned):
    plans: List[LibraryPlan] = []


def in_library(p: dict) -> bool:
    return bool(p.get("intro")) and not p["profile"].get("safety") and (p["reviewed"] or p.get("source") == "authored")


_COVERS: Optional[Dict[str, str]] = None


def covers() -> Dict[str, str]:
    """slug -> cover URL, from v2/data/library_images.json (read once). Missing file: no covers, the app draws a tile."""
    global _COVERS
    if _COVERS is None:
        try:
            with open(os.path.join(PL.DATA, "library_images.json"), encoding="utf-8") as f:
                _COVERS = json.load(f).get("images", {})
        except (OSError, ValueError):
            _COVERS = {}
    return _COVERS


@router.get("/library")
async def library() -> LibraryResponse:
    return LibraryResponse(plans=[LibraryPlan(**plan_out(p).model_dump(), intro=p["intro"], image=covers().get(p["slug"]))
                                  for p in PL.PLANS if in_library(p)])


# The app's plan walkthrough: every day of one Library plan at once, verse by verse, with the plan's reviewed words.
# Nothing here is written by a model: the verse is the library's, the meaning and the day's line are the plan's own.
class WalkStep(BaseModel):
    day: int
    job: str  # see | why | steady | act | story
    heading: Optional[str] = None
    verse: Optional[RecommendedVerse] = None  # the day's verse (None on a story day)
    story: Optional[StoryCard] = None  # the day's story (Day 7)
    meaning: Optional[str] = None  # what the verse or story means here (the plan's reviewed words)
    today: Optional[str] = None  # one small thing to try today
    note: Optional[str] = None  # a caution the plan keeps beside this verse; always show it when present


class LibraryWalk(Versioned):
    slug: str
    title: str
    intro: str
    image: Optional[str] = None
    steps: List[WalkStep]


_WALKS: Dict[str, LibraryWalk] = {}


def core_teaching(vid: Optional[str]) -> Optional[str]:
    """A day whose web verse was replaced has no reviewed words: the verse research's plain statement of its teaching."""
    return (PL.CONTEXT.get(vid) or {}).get("core_teaching") if vid else None


@router.get("/library/{slug}")
async def library_plan(slug: str) -> LibraryWalk:
    if slug in _WALKS:
        return _WALKS[slug]
    p = PL.BY_SLUG.get(slug)
    if p is None or not in_library(p):
        raise HTTPException(404, f"no library plan {slug!r}")
    steps = []
    for d in p["days"]:
        card = V.verse_card(E, rec, d["verse"], JOB_BEAT[d["job"]], 1.0, []) if d.get("verse") else None
        story = story_out(p, d)
        if card is None and story is None:
            continue  # a verse the library no longer has: skip the day rather than show an empty step
        steps.append(WalkStep(day=d["day"], job=d["job"], heading=d.get("heading"), verse=card, story=story,
                              meaning=d.get("for_you") or core_teaching(d.get("verse")), today=d.get("today"), note=d.get("note")))
    walk = LibraryWalk(slug=slug, title=p["title"], intro=p["intro"], image=covers().get(slug), steps=steps)
    _WALKS[slug] = walk
    return walk
