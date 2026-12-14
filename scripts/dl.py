"""הורדת התנ"ך מספריא.  שימוש: python3 dl.py raw.json ["שם גרסה"]"""
import json, subprocess, sys, time, urllib.parse
out = sys.argv[1]
VERSION = sys.argv[2] if len(sys.argv) > 2 else "Miqra according to the Masorah"

def get(url):
    for attempt in range(4):
        r = subprocess.run(["curl", "-sfL", "--max-time", "90", url], capture_output=True)
        if r.returncode == 0:
            return json.loads(r.stdout)
        time.sleep(2 * (attempt + 1))
    raise SystemExit("download failed: " + url)

index = get("https://www.sefaria.org/api/index")
tanakh = next(c for c in index if c.get("category") == "Tanakh")
res = []
for part in ("Torah", "Prophets", "Writings"):
    cat = next(c for c in tanakh["contents"] if c.get("category") == part)
    for b in sorted((b for b in cat["contents"] if "title" in b), key=lambda b: b["order"]):
        q = urllib.parse.quote(b["title"].replace(" ", "_"))
        d = get(f"https://www.sefaria.org/api/v3/texts/{q}?version=hebrew|{urllib.parse.quote(VERSION)}")
        v = d["versions"][0]
        res.append({"part": part, "title": b["title"], "he": b["heTitle"],
                    "version": v["versionTitle"], "license": v["license"], "text": v["text"]})
        print(b["heTitle"], v["versionTitle"], len(v["text"]), sum(map(len, v["text"])), flush=True)
# חלוקת התורה לפרשות ולעליות
for r in res[:5]:
    nodes = get(f"https://www.sefaria.org/api/v2/raw/index/{r['title']}")["alt_structs"]["Parasha"]["nodes"]
    r["parashot"] = [[n["sharedTitle"], n["refs"]] for n in nodes]

json.dump(res, open(out, "w"), ensure_ascii=False)
print("books", len(res), "chapters", sum(len(r["text"]) for r in res), "verses", sum(len(c) for r in res for c in r["text"]))
