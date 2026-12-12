"""Listen v2 (app 3.0.2+): new scripts and a lighter echo for listen_v 2, and nothing changes for older apps."""
from __future__ import annotations

import types
from pathlib import Path

import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from ai import recommender as rec_mod
from common.config import settings
from server import narration
from v2 import listen as L

DATA = Path(__file__).resolve().parents[1] / "data"


def legacy_echo(x, sr):
    """The echo exactly as it was before listen_v 2 existed."""
    d = max(1, int(sr * settings.echo_delay_ms / 1000))
    g = settings.echo_feedback
    repeats = int(np.ceil(np.log(1e-3) / np.log(g))) if 0 < g < 1 else 0
    n = len(x) + d * (repeats + 1)
    dry = np.zeros(n, np.float32)
    dry[:len(x)] = x
    room = dry.copy()
    for ms, gain in ((23, 0.22), (41, 0.15)):
        e = int(sr * ms / 1000)
        room[e:] += gain * dry[:n - e]
    wet = np.zeros(n, np.float32)
    for start in range(d, n, d):
        end = min(start + d, n)
        wet[start:end] = room[start - d:end - d] + g * wet[start - d:end - d]
    y = room + settings.echo_wet * wet
    peak, before = float(np.max(np.abs(y)) or 1.0), float(np.max(np.abs(x)) or 1.0)
    y *= before / peak
    tail = np.nonzero(np.abs(y) > 1e-3)[0]
    return y[: (tail[-1] + 1) if len(tail) else len(x)]


# ── Older apps: byte for byte as before ──────────────────────────────────────
def test_old_apps_keep_their_audio_keys(monkeypatch):
    monkeypatch.setattr(narration, "_lame", lambda: object())
    legacy = (f"{settings.tts_model}|{settings.tts_speaker}|{settings.tts_pace}|{settings.tts_shloka_speaker}|"
              f"{settings.tts_shloka_lang}|{settings.tts_shloka_pace}|{settings.tts_sample_rate}"
              f"|echo{settings.echo_delay_ms}/{settings.echo_feedback}/{settings.echo_wet}")
    assert narration._voices() == legacy == narration._voices(1)
    assert narration._voices(2) != legacy
    assert narration._key("x", "en-IN") == narration._key("x", "en-IN", 1) != narration._key("x", "en-IN", 2)


def test_old_apps_keep_their_echo():
    sr = 22050
    x = (np.sin(np.linspace(0, 400, sr)) * 0.5).astype(np.float32)
    assert np.allclose(narration.echo(x, sr), legacy_echo(x, sr))


def test_the_new_echo_is_lighter():
    sr = 22050
    x = np.zeros(sr, np.float32)
    x[100] = 1.0
    old, new = narration.echo(x, sr, 1), narration.echo(x, sr, 2)
    assert len(new) < len(old)                                    # a shorter tail
    hop = lambda y, ms: float(np.max(np.abs(y[100 + int(sr * ms / 1000) - 40: 100 + int(sr * ms / 1000) + 40])))
    assert hop(new, settings.echo_v2_delay_ms) < hop(old, settings.echo_delay_ms)   # a quieter first repeat


def test_request_defaults_to_the_old_path():
    r = narration.NarrationRequest(verse_id="bg.6.34")
    assert r.listen_v == 1 and r.feeling is None and r.note is None and r.situation is None


# ── The person, as the writer meets them ─────────────────────────────────────
def person(**kw):
    base = dict(age="35_44", stages=["working", "raising_kids"], feeling="overthinking", situation=None, note=None, ai=True)
    return types.SimpleNamespace(**{**base, **kw})


def test_age_reaches_the_writer_as_a_generation_never_a_band():
    b = L.person_block(person())
    assert "millennial" in b and "35 to 44" not in b and "35_44" not in b
    assert "Gen Z" in L.person_block(person(age="u25")) and "Gen X" in L.person_block(person(age="45_54"))


def test_a_profile_with_every_stage_ticked_says_nothing_about_life_stage():
    many = ["studying", "working", "own_thing", "raising_kids", "caring_parents"]
    assert "Their life right now" not in L.person_block(person(stages=many))


def test_both_prompts_forbid_reading_the_answers_back():
    for p in (L.ONBOARDING_PROMPT, L.DAY_PROMPT):
        assert "Never read it back" in p and "Never say their age, their generation" in p
        assert "preview of tomorrow" in p
    assert "This verse was picked for that feeling" in L.ONBOARDING_PROMPT and "open_picked" not in L.JSON_DAY1


# ── The hook ─────────────────────────────────────────────────────────────────
ITEM = {"kind": "verse", "speaker": "Arjuna", "listener": "Krishna", "line": "The mind is restless.", "id": "bg.6.34"}


def test_the_open_must_name_who_speaks_the_verse():
    ok = ("You open the books and your mind is already back on the phone. This verse was picked for that restlessness. "
          "Arjuna, the greatest archer of his day, told Krishna the same: holding the mind felt like holding the wind.")
    assert L.check_open(ok, ITEM)[0] == ok
    mirror = ("You open the books and your mind is already back on the phone. You try to hold it still and it slips away "
              "again and again, and the evening goes by while the page in front of you stays exactly where it was.")
    assert L.check_open(mirror, ITEM) == (None, "no_hook")


def test_a_long_open_is_refused_not_trimmed():
    long = " ".join(["You sit with it."] * 16) + " Arjuna said so."
    text, why = L.check_open(long, ITEM)
    assert text is None and why.startswith("open_words:")


def test_with_no_open_the_plain_line_goes_first():
    parts = [("scene", "On the field. Arjuna said:"), ("sanskrit", "चञ्चलं हि मनः"), ("line", "In plain words: The mind is restless."),
             ("unpack", "...")]
    out = L.hook_first(parts)
    assert out[0] == ("open", "The mind is restless.") and out[1:] == parts
    assert L.hook_first([("open", "x")] + parts)[0] == ("open", "x")


# ── Tomorrow ─────────────────────────────────────────────────────────────────
PLAN = {"days": [{"day": 1, "job": "see", "verse": None}, {"day": 2, "job": "why", "heading": "What's underneath"},
                 {"day": 3, "job": "story", "story": {"title": "Vidura's warning"}, "story_role": "mirror"},
                 {"day": 4, "job": "steady"}, {"day": 5, "job": "act"}, {"day": 6, "job": "steady"},
                 {"day": 7, "job": "story", "story": {"title": "Vidura's warning"}, "story_role": "turn"}]}


def test_day1_close_previews_tomorrow_then_the_week():
    c = L.composed_close(PLAN, 1)
    assert c.startswith("Tomorrow, we look at what sits underneath it.") and "Later this week" in c


def test_day_n_close_previews_tomorrow_and_day7_closes_the_week():
    assert L.composed_close(PLAN, 2).startswith("Tomorrow, we look at someone in the texts")
    assert "go deeper" in L.composed_close(PLAN, 7)
    lines = L.tomorrow_lines(PLAN, 2)
    assert "Vidura's warning" in lines[0] and "do not say how the story ends" in lines[0]


# ── The endpoint ─────────────────────────────────────────────────────────────
@pytest.fixture()
def client(tmp_path, monkeypatch):
    rec_mod.init_recommender(library_path=str(DATA / "taxonomy" / "wisdom_library.json"), cache_dir=str(DATA), embed=None)
    monkeypatch.setattr(settings, "narration_cache_dir", str(tmp_path))
    monkeypatch.setattr(settings, "narration_echo", False)
    monkeypatch.setattr(narration, "synthesize", lambda text, lang, speaker=None, pace=None, codec="mp3": b"ID3fake-mp3")
    a = FastAPI()
    a.include_router(narration.router, prefix="/api/v1")
    return TestClient(a)


def test_old_request_gets_the_old_script(client):
    r = client.post("/api/v1/narration", json={"verse_id": "bg.6.34", "ai": False})
    if r.status_code == 404:
        pytest.skip("library ids differ")
    kinds = [x["kind"] for x in r.json()["segments"]]
    assert kinds[0] == "scene" and "listen_v2:fallback" not in r.json()["flags"]


def test_v2_without_consent_puts_the_verse_first_and_ignores_the_person(client, monkeypatch):
    called = []
    async def none(req):
        called.append(req)
        return None
    monkeypatch.setattr(narration, "compose_v2", none)
    r = client.post("/api/v1/narration", json={"verse_id": "bg.6.34", "ai": False, "listen_v": 2, "age": "35_44",
                                                "feeling": "overthinking", "note": "my boss", "situation": "overthinking"})
    if r.status_code == 404:
        pytest.skip("library ids differ")
    j = r.json()
    assert j["segments"][0]["kind"] == "open" and "In plain words" not in j["segments"][0]["text"]
    assert called and called[0].note is None and called[0].feeling is None and called[0].age is None


def test_a_line_that_reads_the_answers_back_is_refused():
    o = person()
    assert L.check_part(o, "You told us you cannot switch your mind off.") == "reads_answers_back"
    assert L.check_part(o, "You picked this feeling for a reason.") == "reads_answers_back"
    assert L.check_part(o, "You sit with it a little longer tonight.") is None


def test_the_picked_line_and_moment_are_fitted_and_the_verse_never_cut():
    raw = {"open_moment": "You sit at the desk. The report is open. Nothing moves. Your mind keeps going back to the meeting.",
           "open_picked": "This verse was picked for uneasy.",
           "open_verse": "Arjuna, the warrior prince, tells Krishna the mind is restless and stubborn, as hard to hold as the wind."}
    joined, why = L.join_open(raw, True, "uneasy")
    assert why == "" and joined.endswith(raw["open_verse"]) and "picked for that uneasy feeling." in joined
    assert "picked for uneasy" not in joined
    raw["open_verse"] = " ".join(["word"] * 40) + " Arjuna."
    assert L.join_open(raw, True) == (None, "open_verse:words:0")          # one long sentence: nothing whole fits
    raw["open_verse"] = "Arjuna, the warrior prince, tells Krishna the mind is as hard to hold as the wind. " + " ".join(["more"] * 30) + "."
    joined, _ = L.join_open(raw, True)
    assert joined.endswith("as hard to hold as the wind.") and L.check_open(joined, ITEM)[0]


def test_spoken_names_lose_editorial_brackets_and_the_reader():
    it = L.spoken_item({"speaker": "Krishna (message to Yashoda)", "listener": "Yashoda"})
    assert it["speaker"] == "Krishna" and it["listener"] == "Yashoda"
    assert L.spoken_item({"speaker": "Bhartrihari", "listener": "Reader"})["listener"] is None


def test_every_feeling_has_a_picked_line():
    from ai.harness_v2.vocab import EMOTIONS
    assert set(EMOTIONS) <= set(L.FEEL_PICK)
    assert L.picked_line("uneasy") == "This verse was picked for that uneasy feeling."


def test_a_long_moment_is_cut_at_a_comma():
    long = "You sit at the dinner table, his plate still untouched, the television on for no one, and the house too quiet to bear tonight."
    assert L._fit_sentences(long, 12, clause=True) == "You sit at the dinner table, his plate still untouched."
    assert L._fit_sentences(long, 12) == ""


def test_the_picked_line_survives_a_long_moment():
    raw = {"open_moment": "You wake before the children and stare at the ceiling, the bills on the table, the phone face down, the day already heavy.",
           "open_verse": "Tulsidas, the poet, looks back on a time of high hopes and no luck at all, with no job and no trade to fall back on, and says the name of Ram saved him."}
    joined, why = L.join_open(raw, True, "anxious")
    assert why == "" and "This verse was picked for that anxious, unsettled feeling." in joined and joined.endswith("saved him.")
    assert len(L.WORD_RE.findall(joined)) <= L.OPEN_WORDS[1]


def test_a_part_that_lost_a_name_is_refused():
    raw = "Krishna has just killed Kamsa and remains in Mathura. He sends Uddhava with a message for Yashoda."
    garbled = "Krishna has just killed and remains in Mathura. He sends with a message for Yashoda."
    assert L.names_stripped(raw, garbled) and not L.names_stripped(raw, raw)
    assert not L.names_stripped("Arjuna stands on the field. And Arjuna said:", "Arjuna stands on the field.")  # trimmed, not stripped


def test_the_hand_over_names_who_speaks_the_verse():
    item = {"kind": "verse", "speaker": "Narada", "listener": "Sanatkumara"}
    assert L.fix_speaker("Narada lists all he knows. And Sanatkumara replied:", item) == "Narada lists all he knows. Narada said:"
    assert L.fix_speaker("Narada lists all he knows. And Narada said:", item).endswith("And Narada said:")
    assert L.fix_speaker("He lists all he knows. And he puts it this way:", item).endswith("he puts it this way:")


def test_screen_lines_lose_read_back_sentences():
    assert L.no_readback("You are studying. You tapped that you can't control cravings. Arjuna asks why.") == "You are studying. Arjuna asks why."


def test_a_quoted_line_ends_once():
    assert L.QUOTE_STOP.sub(r"\1", 'In plain words: "My eyes will not listen; they flow like monsoon rivers.".') == \
        'In plain words: "My eyes will not listen; they flow like monsoon rivers."'


# ── Every day: anchored to them, picking up from yesterday ────────────────────
def test_every_part_is_anchored_to_their_situation():
    for p in (L.ONBOARDING_PROMPT, L.DAY_PROMPT):
        assert "Their situation is the anchor of every part, on every day" in p
    assert "THE THREAD FROM YESTERDAY" in L.DAY_PROMPT and "THE THREAD FROM YESTERDAY" not in L.ONBOARDING_PROMPT


def test_previous_days_come_from_the_app_else_the_plan():
    plan = {"days": [{"day": 1, "verse": "bg.2.47"}, {"day": 2, "verse": "bg.18.14"}, {"day": 3, "story": {"id": "st.x"}}, {"day": 4, "verse": "bg.6.5"}]}
    assert L.previous_ids(plan, 4) == ["bg.2.47", "bg.18.14", "st.x"]
    assert L.previous_ids(plan, 4, ["bg.2.48", "bg.18.14", "card.x"]) == ["bg.2.48", "bg.18.14", "card.x"]   # what they saw wins
    assert L.previous_ids(plan, 1) == []


def test_yesterday_is_given_whole_and_its_names_may_be_used():
    b = {"kind": "verse", "ref": "Bhagavad Gita 2.47", "who": "Krishna to Arjuna", "line": "Your work is yours to do.", "core": "Act without clinging to results."}
    lines = L.yesterday_lines(b, 3)
    assert lines[0].startswith("YESTERDAY (Day 2)") and any("Krishna to Arjuna" in x for x in lines) and any("Act without" in x for x in lines)
    assert "Krishna" in L.yesterday_source(b) and L.yesterday_source(None) == ""


def test_older_apps_keep_the_day_prompt_as_it_was():
    from v2 import plans as PL
    assert "You may link to an earlier day in a few words when it helps the week read as one." in PL.DAY_PROMPT
    assert "Yesterday" not in PL.DAY_PROMPT and "Connect it to yesterday's verse" in PL.DAY_PROMPT_THREAD
    assert "Their situation is the anchor of every day" in PL.DAY_PROMPT_THREAD


def test_thread_readings_count_the_tapped_situations_people():
    from v2 import plans as PL
    o = types.SimpleNamespace(note=None, ai=True, stages=["working"], situation="inlaws")
    text = "Draupadi tells Satyabhama that control kills love. When your in-laws comment on every meal, this is the ground you can stand on."
    assert PL.check(o, text) is not None              # older apps: unchanged
    assert PL.check(o, text, chips=True) is None      # 3.0.2: in-laws come with the in-laws situation


def test_possessive_names_are_not_read_as_stripped():
    raw = "Krishna's wife Satyabhama asks Draupadi what charm keeps her husbands devoted. And Draupadi puts it this way: "
    assert not L.names_stripped(raw, raw.strip())
    assert L.names_stripped("Draupadi, the wife of the Pandavas, tells her.", "Draupadi, the wife of the, tells her.")


def test_day_opens_turn_a_new_side_each_day():
    angles = [L.open_angle(d) for d in range(2, 8)]
    assert len(set(angles)) == 6 and L.open_angle(8) == L.open_angle(2)


def test_titles_dropped_by_the_cleaner_are_not_lost_names():
    raw = "Tomorrow Vidura speaks to the sleepless King Dhritarashtra the night before the peace talks."
    assert not L.names_stripped(raw, raw.replace("King ", ""))


def test_a_speaker_named_in_english_still_hooks():
    item = {"kind": "verse", "speaker": "Hamsa"}
    text = "Your chest stays tight when their voices fill the room at dinner. A golden swan tells the Sadhyas that the wise stay quiet in a crowd."
    assert L.check_open(text, item)[0]


def test_a_story_with_no_line_does_not_hand_over():
    t = "He fell to the ground and wept. and he says:"
    assert L.DANGLING_HANDOVER.sub(".", t).replace("..", ".") == "He fell to the ground and wept."
