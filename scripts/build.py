"""בניית tanach.json מתוך הקובץ שהורד ע"י dl.py.  שימוש: python3 build.py raw.json ../tanach.json

סימון בטקסט: \\n = פרשה פתוחה, שני רווחי-em = פרשה סתומה או רווח שבין צלעות השירה,
<span class="k"> = כתיב, <span class="q"> = קרי."""
import html, json, re, sys
raw = json.load(open(sys.argv[1])); out = sys.argv[2]
GAP = "  "
PARTS = {"Torah": "תורה", "Prophets": "נביאים", "Writings": "כתובים"}
GROUPS = {"Joshua": "נביאים ראשונים", "Isaiah": "נביאים אחרונים", "Hosea": "תרי עשר",
          "Psalms": "ספרי אמ״ת", "Song of Songs": "חמש מגילות", "Daniel": "דניאל, עזרא ונחמיה, דברי הימים"}

def clean(v):
    if v.strip() == "—":                                              # יהושע כא, לו–לז
        return '<span class="cite">(הפסוק אינו מופיע בנוסח זה)</span>'
    v = re.sub(r'<sup class="footnote-marker">.*?</sup>', '', v)      # הערות נוסח
    v = re.sub(r'<i class="footnote">.*?</i>', '', v)
    v = re.sub(r'<(b|small)>׀</\1>', '׀', v)
    v = v.replace('<span class="mam-spi-pe">{פ}</span>', '').replace('<br>', '\n')
    v = v.replace('<span class="mam-spi-samekh">{ס}</span>', GAP)
    v = re.sub(r'<span class="mam-(?:implicit-maqaf|kq-trivial|spi-invnun)">(.*?)</span>', r'\1', v)
    v = re.sub(r'<span class="mam-kq">((?:<span class="mam-kq-[kq]">.*?</span>\s*)+)</span>', r'\1', v)
    v = v.replace('class="mam-kq-k"', 'class="k"').replace('class="mam-kq-q"', 'class="q"')
    v = re.sub(r'(?:&nbsp;){3,}', GAP, v)
    v = html.unescape(v).replace('\xa0', ' ')
    v = re.sub(r' * [  ]*', GAP, v)
    v = re.sub(r' *\n[  \n]*', '\n', v)
    v = re.sub(r'\s׀', '\u202f׀', v)                                  # פסק לא יורד לבדו לתחילת שורה
    v = re.sub(r' {2,}', ' ', v).strip('  ')
    rest = re.sub(r'<span class="[kq]">[^<]*(?:<(big|small)>[^<]*</\1>[^<]*)*</span>|<(big|small|sup)>[^<]*</\2>', '', v)
    assert not re.search(r'[<>&{}*]', rest), v
    assert v.count('<span') == v.count('</span>'), v
    return v

books = []
for b in raw:
    e = {"k": re.sub(r'[^a-z]+', '-', b["title"].lower()), "name": b["he"], "part": list(PARTS).index(b["part"]),
         "ch": [[clean(v) for v in c] for c in b["text"]]}
    if b["title"] in GROUPS: e["group"] = GROUPS[b["title"]]
    books.append(e)
n = sum(len(b["ch"]) for b in books)
assert (len(books), n, len({b["k"] for b in books})) == (39, 929, 39)
assert all(v.strip() for b in books for c in b["ch"] for v in c)
letters = lambda s: re.sub(r'[^א-ת]', '', s)
strip = lambda v: re.sub(r'<i class="footnote">.*?</i>|<span class="mam-spi-(?:pe|samekh)">.*?</span>|<[^>]+>', '', v)
for b, r in zip(books, raw):                                          # אף אות לא אבדה בניקוי
    for c, rc in zip(b["ch"], r["text"]):
        for v, rv in zip(c, rc):
            assert rv.strip() == "—" or letters(re.sub(r'<[^>]+>', '', v)) == letters(strip(rv)), (b["k"], rv, v)
# פרשות השבוע: a = תחילת כל אחת משבע העליות [פרק, פסוק]. כל עליה נמשכת עד תחילת הבאה
NAMES = """בראשית|נח|לך לך|וירא|חיי שרה|תולדות|ויצא|וישלח|וישב|מקץ|ויגש|ויחי
שמות|וארא|בא|בשלח|יתרו|משפטים|תרומה|תצוה|כי תשא|ויקהל|פקודי
ויקרא|צו|שמיני|תזריע|מצורע|אחרי מות|קדושים|אמור|בהר|בחוקותי
במדבר|נשא|בהעלותך|שלח|קרח|חוקת|בלק|פינחס|מטות|מסעי
דברים|ואתחנן|עקב|ראה|שופטים|כי תצא|כי תבוא|נצבים|וילך|האזינו|וזאת הברכה"""
parashot = []
for i, (r, names) in enumerate(zip(raw, NAMES.split("\n"))):
    names = names.split("|")
    assert len(names) == len(r["parashot"]), r["title"]
    verses = [(c + 1, v + 1) for c, ch in enumerate(r["text"]) for v in range(len(ch))]
    expect = 0
    for name, (en, refs) in zip(names, r["parashot"]):
        starts = []
        assert len(refs) == 7, en
        for ref in refs:
            a, z = re.split(r"[-–]", ref.rsplit(" ", 1)[1])
            a = tuple(map(int, a.split(":")))
            z = tuple(map(int, z.split(":"))) if ":" in z else (a[0], int(z))
            assert verses.index(a) == expect, (en, ref)            # העליות רצופות, בלי חורים וחפיפות
            expect = verses.index(z) + 1
            starts.append(a)
        parashot.append({"k": re.sub(r"[^a-z]+", "-", en.lower().replace("'", "")), "name": name, "b": i, "a": starts})
    assert expect == len(verses), r["title"]
assert len(parashot) == len({p["k"] for p in parashot}) == 54
json.dump({"source": "Miqra according to the Masorah (Sefaria / Wikisource), CC BY-SA",
           "parts": list(PARTS.values()), "books": books, "parashot": parashot}, open(out, "w"), ensure_ascii=False, separators=(',', ':'))
print(n, "פרקים", sum(len(c) for b in books for c in b["ch"]), "פסוקים")
