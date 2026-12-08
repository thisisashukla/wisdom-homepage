"""
Uploads the Library cover images (one WebP per plan slug) to Supabase Storage and writes v2/data/library_images.json,
which GET /api/v2/library reads to give each plan its `image`.

    python v2/tools/upload_library_covers.py ~/mnt/sanscripts/library_covers

Covers: 720x960 WebP, drawn in Grok Imagine (4 Dec 2026) from the prompts in that folder's prompts.json.
Stored at wisdom-homepage/library/<slug>.webp (public bucket). The URL carries ?v=<hash of the file>, so a redrawn
cover replaces the cached one in the app.
"""
import hashlib
import json
import os
import sys

import requests

BACKEND = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(BACKEND, "v2", "data", "library_images.json")
BUCKET, PREFIX = "wisdom-homepage", "library"


def env() -> dict:
    vals = {}
    for line in open(os.path.join(BACKEND, ".env.supabase.local")):
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            vals[k.strip()] = v.strip().strip('"').strip("'")
    return vals


def main(folder: str) -> None:
    e = env()
    base, key = e["SUPABASE_URL"].rstrip("/"), e["SUPABASE_SERVICE_ROLE_KEY"]
    plans = {p["slug"] for p in json.load(open(os.path.join(BACKEND, "v2", "data", "plans.json")))["plans"]}
    images = {}
    for name in sorted(os.listdir(folder)):
        slug, ext = os.path.splitext(name)
        if ext != ".webp" or slug not in plans:
            continue
        body = open(os.path.join(folder, name), "rb").read()
        path = f"{PREFIX}/{name}"
        r = requests.post(f"{base}/storage/v1/object/{BUCKET}/{path}", data=body, timeout=60,
                          headers={"Authorization": f"Bearer {key}", "apikey": key, "Content-Type": "image/webp",
                                   "x-upsert": "true", "Cache-Control": "max-age=31536000"})
        r.raise_for_status()
        images[slug] = f"{base}/storage/v1/object/public/{BUCKET}/{path}?v={hashlib.sha1(body).hexdigest()[:8]}"
        print(slug, len(body) // 1024, "KB")
    json.dump({"images": images}, open(OUT, "w"), indent=1)
    print(f"{len(images)} covers -> {OUT}")


if __name__ == "__main__":
    main(os.path.expanduser(sys.argv[1]))
