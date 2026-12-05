#!/usr/bin/env python3
# يبني courses.json من شيت الدورات المنشور (CSV). ما يلمسش أي بيانات شخصية.
import csv, io, json, os, urllib.request, datetime, hashlib

SHEET = os.environ.get("COURSES_CSV", "").strip() or (
    "https://docs.google.com/spreadsheets/d/1--G1AsNsdZ9XNz2yU65bVap5-84y_RWv6uJ75tCe-4g"
    "/gviz/tq?tqx=out:csv&sheet=%D8%A7%D9%84%D8%AF%D9%88%D8%B1%D8%A7%D8%AA"
)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "courses.json")


def build():
    raw = urllib.request.urlopen(SHEET, timeout=45).read().decode("utf-8-sig")
    rows = list(csv.reader(io.StringIO(raw)))
    items = []
    for r in rows[1:]:
        r = [c.strip() for c in r] + [""] * 7
        title = r[0]
        if not title:
            continue
        status = r[6]
        if "محذوف" in status or "مخفي" in status:
            continue
        when = r[3]
        date, time = (when.split(" ", 1) + [""])[:2] if " " in when else (when, "")
        seats = int(r[5]) if r[5].isdigit() else 0
        cid = "c-" + hashlib.md5((title + "|" + when).encode("utf-8")).hexdigest()[:6]
        items.append({
            "id": cid, "title": title, "subject": r[1], "stage": "",
            "trainer": r[2], "date": date, "time": time, "place": r[4],
            "seats": seats, "taken": 0, "status": status or "مفتوح",
        })
    return {
        "generatedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "google-sheet",
        "items": items,
    }


def main():
    data = build()
    new = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    old = ""
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            old = f.read()
    if old.strip() == new.strip():
        print("no change")
        return 0
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(new)
    print("updated: %d courses" % len(data["items"]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
