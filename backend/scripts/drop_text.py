"""
drop_text.py: remove one text (e.g. viv, Vivekananda) from every data file the backend serves from.

    python scripts/drop_text.py viv "prose sayings with no source verse"

Libraries (v2 and v3): its verses and prasangs go, each verse is listed under "dropped" with the reason.
Graph, pools, stories, labels, story text, verse roles/enrichment, verse research: every id of the text goes
(verses "<text>.", stories "st.<text>.", threads "thr.<text>.", chains "chain:<text>.", prasangs "prasang:<text>.").
A pooled week day that was the text's verse moves to its first alternate from another text; a week with a day left
empty is dropped (rebuild the pools in sanscripts/plan_engine_v3 to refill them).
Embedding caches keyed on the library hash are carried over row for row, so nothing re-embeds at start-up.

Then rebuild the plans: python v2/tools/build_plans.py (it fails loudly on any plan still using the text).
"""
import collections
import glob
import hashlib
import json
import os
import re
import sys

import numpy as np

B = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(B, "data")
TEXT, WHY = sys.argv[1], sys.argv[2]
OURS = re.compile(rf"^(st\.|thr\.|chain:|prasang:)?{re.escape(TEXT)}\.")


def ours(x):
    return isinstance(x, str) and bool(OURS.match(x))


def scrub(x):
    """Every list inside x without the text's ids (and without records whose first item is one)."""
    if isinstance(x, dict):
        return {k: scrub(v) for k, v in x.items()}
    if isinstance(x, list):
        return [scrub(v) for v in x if not ours(v) and not (isinstance(v, list) and v and ours(v[0]))]
    return x


def load(p):
    return json.load(open(p, encoding="utf-8"))


def save(p, x, **kw):
    json.dump(x, open(p, "w", encoding="utf-8"), ensure_ascii=False, **kw)


def library(name):
    p = os.path.join(D, "taxonomy", name)
    lib, old = load(p), open(p, "rb").read()
    gone = [v["id"] for v in lib["verses"] if v.get("text") == TEXT]
    lib["verses"] = scrub([v for v in lib["verses"] if v.get("text") != TEXT])
    lib["prasangs"] = scrub([x for x in lib["prasangs"] if not ours(x["id"])])
    lib["pairs"] = scrub(lib.get("pairs") or [])
    lib["dropped"] = [x for x in lib.get("dropped") or [] if x["id"] not in gone] + [{"id": i, "why": WHY} for i in gone]
    save(p, lib, indent=1)
    print(f"{name}: -{len(gone)} verses, {len(lib['verses'])} left")
    return hashlib.sha1(old).hexdigest()[:12], hashlib.sha1(open(p, "rb").read()).hexdigest()[:12]


def carry_cache(old, new, ids, rows):
    """Copy the caches named old* to new*, without the text's rows (ids and rows: their per-item arrays)."""
    for p in glob.glob(os.path.join(D, old + "*.npz")):
        z = dict(np.load(p, allow_pickle=False))
        keep = np.array([not ours(str(i)) for i in z[ids]])
        z.update({k: z[k][keep] for k in (ids, rows)})
        out = os.path.basename(p).replace(old, new)
        np.savez(os.path.join(D, out), **z)
        print(f"{os.path.basename(p)} -> {out}: -{int((~keep).sum())} rows")


def main():
    old, new = library("wisdom_library.json")
    library("wisdom_library.v3.json")
    carry_cache(f"recommend_emb_{old}", f"recommend_emb_{new}", "ids", "verses")
    carry_cache(f"plan_emb_{old}", f"plan_emb_{new}", "prasang_ids", "prasangs")

    p = os.path.join(D, "plan_v3", "wisdom_graph.json")
    g = load(p)
    g["nodes"] = scrub({k: n for k, n in g["nodes"].items() if not ours(k)})
    g["edges"] = [e for e in g["edges"] if not any(ours(e.get(k)) for k in ("s", "t", "src"))]  # src: a chain of the text
    g["meta"].update(nodes=len(g["nodes"]), edges=len(g["edges"]),
                     by_type=dict(collections.Counter(n.get("type") for n in g["nodes"].values())),
                     by_rel=dict(collections.Counter(e["rel"] for e in g["edges"])),
                     dropped_texts=sorted(set(g["meta"].get("dropped_texts", [])) | {TEXT}))
    save(p, g, separators=(",", ":"))
    print(f"graph: {len(g['nodes'])} nodes, {len(g['edges'])} edges")

    p = os.path.join(D, "plan_v3", "pools.json")
    pools = load(p)
    moved = lost = 0
    for cells in pools["weeks"].values():
        for st, weeks in cells.items():
            for w in weeks:
                for d in w:
                    if ours(d[0]):
                        alt = next((a for a in d[2] if not ours(a)), None)
                        d[0], d[1], moved = alt, f"{alt} (alternate: {TEXT} dropped)", moved + 1
                    d[2] = [a for a in d[2] if not ours(a) and a != d[0]]
            kept = [w for w in weeks if all(d[0] for d in w)]  # a day with no alternate left: the week goes
            lost, cells[st] = lost + len(weeks) - len(kept), kept
    pools["day1"] = scrub(pools["day1"])
    pools["verses"] = {k: v for k, v in pools["verses"].items() if not ours(k)}
    save(p, pools, separators=(",", ":"))
    print(f"pools: {moved} week days moved to an alternate, {lost} weeks with no alternate left dropped")

    p = os.path.join(D, "plan_v3", "story_text.json")
    save(p, {k: v for k, v in load(p).items() if not ours(k)}, indent=0)
    for p in glob.glob(os.path.join(D, "plan_v3", "stories", "*.jsonl")) + glob.glob(os.path.join(D, "plan_v3", "labels", "*.jsonl")):
        lines = open(p, encoding="utf-8").read().splitlines()
        keep = [l for l in lines if l.strip() and not ours(json.loads(l).get("id"))]
        if len(keep) != len([l for l in lines if l.strip()]):
            open(p, "w", encoding="utf-8").write("\n".join(keep) + "\n")
            print(f"{os.path.relpath(p, D)}: -{len(lines) - len(keep)} records")

    p = os.path.join(D, "taxonomy", "verse_roles.json")
    x = load(p)
    x["roles"] = {k: v for k, v in x["roles"].items() if not ours(k)}
    save(p, x, indent=0)
    p = os.path.join(D, "taxonomy", "verse_enrich_v3.json")
    save(p, {k: v for k, v in load(p).items() if not ours(k)}, indent=0)
    p = os.path.join(B, "v2", "data", "verse_context.json")
    x = load(p)
    x["verses"] = {k: v for k, v in x["verses"].items() if not ours(k)}
    save(p, x, indent=1)


if __name__ == "__main__":
    main()
