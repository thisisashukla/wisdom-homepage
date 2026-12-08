"""
Prebuilds each authored plan day's "meaning" (What it says) and Listen "script", once, through the same Sarvam pipeline
live plans use (v2/plans.py listen: LISTEN_PROMPT, the narration checks, the library's own Sanskrit), written for a
generic reader of that plan (no note, no age). Story days are grounded in the story's library episode and its key verse.
Results are stored in v2/data/authored_plans.json, which v2/tools/build_plans.py carries into plans.json.

    python v2/tools/prebuild_listen.py [slug ...] [--force]     write what is missing (--force: rewrite)
    python v2/tools/prebuild_listen.py --audio OUTDIR           voice every script with Sarvam Bulbul as narration.py does
    python v2/tools/prebuild_listen.py --warm BASE_URL          after a deploy: one /api/v1/narration call per day, so the
                                                                server makes and stores the MP3 before anyone taps Listen
"""
import asyncio
import json
import logging
import os
import sys
import types

BACKEND = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(BACKEND)
sys.path.insert(0, BACKEND)
logging.basicConfig(level=logging.WARNING)
logging.getLogger("v2").setLevel(logging.INFO)

PATH = os.path.join(BACKEND, "v2", "data", "authored_plans.json")
CHIP = {"how-to-read-the-gita": "reconnect_faith", "passing-on-our-values": "raising_kids_values"}  # the chip each plan answers
RECITE = {"st.bg.sanjaya_remembering": 0, "st.up.father_and_son_back_to_school": 1}  # which key verse a story day recites


def setup():
    from common.config import settings
    from ai.sarvam import init_sarvam
    from ai import consent, plan_v3 as V
    from v2 import plans as PL
    init_sarvam(api_key=settings.sarvam_api_key, model=settings.sarvam_model)
    E = V.engine()
    PL.load(None)
    PL.load_situations(E)
    consent.set_allowed(True)
    return E, V, PL


STAGES = {"passing-on-our-values": ["raising_kids"]}  # who every reader of the plan is (so "your children" is not an invented person)


def reader(slug):
    return types.SimpleNamespace(age="any age", stages=STAGES.get(slug, []), feeling="curious", note=None, ai=True, situation=CHIP.get(slug))


def story_script(E, V, PL, sarvam, slug, plan, d):
    from ai.narration_script import assemble, check_parts, fallback_parts, spoken_sanskrit
    from ai.people import allowed_people
    from ai.voice import grounding_block, item_from_library
    sid = d["story"]["id"]
    card = V.story_card(E, sid, 1.0)
    item = item_from_library(None, E.prasangs.get(card["id"]) or {"id": card["id"], "title_en": card["title"], "summary": card["summary"],
                                                                     "lesson": card["lesson"]}, "story")
    st = E.stories[sid]
    kv = st["key_verses"][RECITE.get(sid, 0)]
    item["line"], item["ref"] = kv["gist"], kv["ref"]
    deva = spoken_sanskrit(kv["sanskrit"])
    o = reader(slug)
    user = (f"THE PERSON\n{PL.person(o)}\n\nTODAY: Day {d['day']} of {plan['title']}. Its job: {PL.JOB_LINE['story']}.\n\nTHE STORY\n"
            f"{grounding_block(item)}\n{PL.describe_story(E, {'id': sid})}\n"
            f"  the app will play: the original verse ({kv['ref']}), then \"In plain words: {kv['gist']}\"\n\n"
            f"Already on their screen as \"For you\" (stay consistent, say it fresh): {d['for_you']}")
    for attempt in (1, 2):
        raw = {k: PL.undash(x) if isinstance(x, str) else x for k, x in (sarvam(PL.LISTEN_PROMPT, user, 1100) or {}).items()}
        good, bad = check_parts(raw, item, "none", allowed_people(None, o.stages)) if raw else ({}, {"all": "empty"})
        for k in list(good):
            if PL.check(o, good[k]):
                bad[k] = PL.check(o, good[k]); good.pop(k)
        if len(good) >= 4:
            break
        logging.getLogger("v2").info("story %s attempt %d dropped %s", sid, attempt, bad)
    parts = {**fallback_parts(item, {"meaning": None, "for_you": d["for_you"]}), **good}
    return None, assemble(item, parts, deva), "model" if good else "composed", bad


def build(slugs, force):
    from server.narration import clean_parts
    from v2 import api as A
    E, V, PL = setup()
    D = json.load(open(PATH, encoding="utf-8"))
    for slug, plan in D["plans"].items():
        if slugs and slug not in slugs:
            continue
        o = reader(slug)
        for d in plan["days"]:
            if d.get("script") and not force:
                continue
            if d.get("verse"):
                for attempt in (1, 2):
                    meaning, parts, src = PL.listen(o, plan, d["verse"], d["for_you"], E, A.sarvam, "both")
                    if src == "model" and meaning:
                        break
                bad = {}
            else:
                meaning, parts, src, bad = story_script(E, V, PL, A.sarvam, slug, plan, d)
            d["script"] = [[k, t] for k, t in clean_parts(parts)]
            d["script_source"] = src
            if meaning:
                d["meaning"] = meaning
            print(f"{slug} day {d['day']}: {src}, {len(d['script'])} parts, meaning {'yes' if meaning else 'no'}{' dropped ' + str(bad) if bad else ''}", flush=True)
            json.dump(D, open(PATH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


def audio(outdir):
    from server.narration import render
    os.makedirs(outdir, exist_ok=True)
    D = json.load(open(PATH, encoding="utf-8"))
    for slug, plan in D["plans"].items():
        for d in plan["days"]:
            if not d.get("script"):
                continue
            p = os.path.join(outdir, f"{slug}-day{d['day']}.mp3")
            if os.path.exists(p) and os.path.getsize(p) > 0:
                continue
            mp3 = asyncio.run(render([tuple(x) for x in d["script"]], "en-IN"))
            open(p, "wb").write(mp3)
            print(p, len(mp3) // 1024, "KB", flush=True)


def warm(base):
    import httpx
    from v2 import plans as PL
    D = json.load(open(PATH, encoding="utf-8"))
    E, V, _ = setup()
    for slug, plan in D["plans"].items():
        for d in plan["days"]:
            body = {"beat": "story" if d.get("story") else {"see": "hook", "why": "diagnose"}.get(d["job"], d["job"]), "week": 1, "ai": True,
                    "for_you": d["for_you"], "meaning": d.get("meaning"), "plan": slug, "day": d["day"]}
            if d.get("verse"):
                body["verse_id"] = d["verse"]
            else:
                body["story_id"] = V.story_card(E, d["story"]["id"], 1.0)["id"]
            r = httpx.post(base.rstrip("/") + "/api/v1/narration", json=body, timeout=120)
            j = r.json() if r.status_code == 200 else {}
            print(slug, d["day"], r.status_code, j.get("cached"), "prebuilt" if "script:prebuilt" in (j.get("flags") or []) else j.get("flags"), j.get("url"), flush=True)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--audio"]:
        audio(a[1])
    elif a[:1] == ["--warm"]:
        warm(a[1])
    else:
        build([x for x in a if not x.startswith("--")], "--force" in a)
