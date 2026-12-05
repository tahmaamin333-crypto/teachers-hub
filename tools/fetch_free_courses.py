#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني free-courses.json من مصادر عربية مجانية (رواق، مهارة تك).
لا ينسخ أي محتوى — بينشر روابط الدورات بس، وبيتأكد إن كل لينك شغال."""
import json, os, re, html, time, urllib.request, urllib.error, datetime, hashlib
import concurrent.futures as cf

UA = {"User-Agent": "Mozilla/5.0 (compatible; elayat-education/1.0; +https://tahmaamin333-crypto.github.io/elayat-education/)"}
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "free-courses.json")
TARGET = int(os.environ.get("TARGET", "30"))

CATS = [
    ("علوم إسلامية", ["فقه", "عقيد", "قرآن", "قران", "تفسير", "مواريث", "واسطي", "نووي", "الحديث النبوي", "السيرة النبوية", "أحكام", "شرح متن", "الأربعين", "منظومة", "قواعد الدين", "شرح كتاب", "كشف الشبهات"]),
    ("تعليم", ["تعليم", "تدريس", "معلم", "مناهج", "مدرسه", "مدرسة", "طلاب", "تربوي", "أطفال", "اطفال", "روضه", "روضة", "صف ", "تأهيل معلمي", "منتسوري", "منتسورى", "صعوبات التعلم"]),
    ("تكنولوجيا", ["ذكاء اصطناعي", "برمجه", "برمجة", "حاسب", "حاسوبي", "الحوسبة", "اكسل", "إكسل", "excel", "office", "أوفيس", "إنترنت الأشياء", "بيانات", "رقمي", "شبكات", "أمن سيبراني", "تطبيقات", "ويب", "copilot", "chatgpt", "تكنولوجيا", "الآلات", "ثلاثية الأبعاد", "طباعة"]),
    ("صحة وسلامة", ["صحه", "صحة", "سلامه", "سلامة", "سكري", "تغذيه", "تغذية", "علاج", "طبي", "نفسي", "رضاعه", "رضاعة", "إسعاف", "اسعاف", "وظيفي"]),
    ("إعلام", ["تحرير إعلامي", "إعلام", "صحفي", "إذاعي", "صحافة"]),
    ("تاريخ وثقافة", ["تاريخ", "الأندلس", "حضارة", "ثقافة", "آثار"]),
    ("تسويق", ["تسويق", "إعلان", "اعلان", "عملاء", "بيع", "علامه", "علامة", "ميديا", "سوشيال"]),
    ("إدارة وريادة", ["إداره", "اداره", "إدارة", "ادارة", "اداري", "إداري", "رياده", "ريادة", "مشروع", "قياده", "قيادة", "مالي", "تمويل", "محاسب", "جوده", "جودة", "استراتيجي", "اقتصاد", "أسهم", "اسهم", "تأمين", "تامين", "kpi", "okr", "pmp", "مشاريع", "تغيير مؤسسي", "رشيقة", "lean", "سلاسل الإمداد", "التجارة الإلكترونية", "بحوث العمليات", "العمليات"]),
    ("تطوير ذاتي", ["تطوير", "مهارات", "تفكير", "تفاوض", "وقت", "اتصال", "نجاح", "ذاتي", "وظيفي", "تطوع", "تميز", "تحرير إعلامي", "صحفي", "ابتكار", "الإبداع"]),
    ("لغات", ["انجليزي", "إنجليزي", "لغه", "لغة", "فرنسي", "نحو", "إعراب", "اعراب", "آجـروميه", "آجروميه", "آجـرومية", "english", "بلاغة", "البيان", "البديع", "الصرف"]),
    ("تصميم", ["تصميم", "جرافيك", "رسم", "فن ", "فوتوشوب"]),
]
TEACH = ["تعليم", "تدريس", "معلم", "مناهج", "مدرسه", "مدرسة", "طلاب", "تربوي", "أطفال", "اطفال", "روضه", "روضة", "تأهيل معلمي", "إدارة صف"]


def get(url, timeout=15):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read().decode("utf-8", "ignore")


def norm(t):
    t = t.lower()
    t = re.sub(r"[\u064B-\u0652\u0640]", "", t)
    for a, b in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي"), ("ـ", "")):
        t = t.replace(a, b)
    return re.sub(r"\s+", " ", t)


def classify(title, desc):
    """التصنيف من العنوان الأول (أدق)، والوصف بديل بس لو العنوان مامش مع أي قاعدة."""
    hay = norm(title)
    cat = "أخرى"
    for name, keys in CATS:
        if any(norm(k) in hay for k in keys):
            cat = name
            break
    teacher = any(norm(k) in hay for k in TEACH)
    return cat, ("teachers" if teacher else "students")


def rwaq():
    items = []
    try:
        sm = get("https://rwaq.org/course-sitemap.xml", 25)
    except Exception as e:
        print("rwaq sitemap failed:", e)
        return items
    urls = [u for u in re.findall(r"<loc>([^<]+)</loc>", sm) if "/course/" in u]

    def one(u):
        try:
            h = get(u, 12)
        except Exception:
            return None
        t = re.search(r'property="og:title"\s+content="([^"]*)"', h)
        d = re.search(r'property="og:description"\s+content="([^"]*)"', h)
        title = re.sub(r"\s*-\s*رواق\s*$", "", html.unescape(t.group(1))).strip() if t else ""
        desc = re.sub(r"\[&hellip;\]|\[…\]", "", html.unescape(d.group(1))) if d else ""
        return {"title": title, "desc": desc[:400], "url": u, "provider": "رواق", "cert": None, "lang": "ar"}

    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        for r in ex.map(one, urls):
            if r and len(r["title"]) >= 8:
                items.append(r)
    return items


def maharatech():
    items = []
    try:
        html_ = get("https://maharatech.gov.eg/course/index.php", 20)
    except Exception as e:
        print("maharatech failed:", e)
        return items
    cats = sorted(set(re.findall(r"course/index\.php\?categoryid=(\d+)", html_)))
    for cid in cats[:20]:
        try:
            page = get("https://maharatech.gov.eg/course/index.php?categoryid=%s" % cid, 15)
        except Exception:
            continue
        for m in re.finditer(r'href="(https?://maharatech\.gov\.eg/course/view\.php\?id=\d+)"><h5>(.*?)</h5>', page, re.S):
            title = re.sub(r"<[^>]+>", " ", m.group(2))
            title = re.sub(r"\s+", " ", html.unescape(title)).strip()
            if len(title) < 8:
                continue
            items.append({"title": title, "desc": "", "url": m.group(1), "provider": "مهارة تك", "cert": True, "lang": "en"})
        if len(items) >= 40:
            break
    return items


def check(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=15) as r:
            return "ok" if r.status < 400 else "unreachable"
    except urllib.error.HTTPError as e:
        return "missing" if e.code in (404, 410) else "unreachable"
    except Exception:
        return "unreachable"


def pick(items):
    """يختار مجموعة متنوعة: كل دورات المدرسين الأول، وبعدين توزيع على التصنيفات."""
    for it in items:
        it["_cat"], aud = classify(it["title"], it.get("desc", ""))
        it["audience"] = ["teachers", "students"] if aud == "teachers" else ["students"]
    teachers = [i for i in items if "teachers" in i["audience"]]
    rest = [i for i in items if "teachers" not in i["audience"]]
    chosen, seen_cat = [], {}
    for i in teachers[:8]:
        chosen.append(i); seen_cat[i["_cat"]] = seen_cat.get(i["_cat"], 0) + 1
    # توزيع بالتبادل على التصنيفات
    by_cat = {}
    for i in rest:
        by_cat.setdefault(i["_cat"], []).append(i)
    order = sorted(by_cat, key=lambda c: (0 if c != "أخرى" else 1, c))
    idx = 0
    while len(chosen) < TARGET and any(by_cat[c] for c in order):
        c = order[idx % len(order)]
        idx += 1
        if by_cat[c]:
            chosen.append(by_cat[c].pop(0))
    return chosen


def main():
    raw = []
    for fn in (rwaq,):
        try:
            raw += fn()
        except Exception as e:
            print("source failed", fn.__name__, e)

    items, seen = [], set()
    for it in raw:
        title = re.sub(r"\s+", " ", it["title"]).strip()
        if len(title) < 8:
            continue
        low = title.lower()
        if any(j in low for j in ("test course", "resources and materials", "preview", "dummy")):
            continue
        key = hashlib.md5(it["url"].encode("utf-8")).hexdigest()[:8]
        if key in seen:
            continue
        seen.add(key)
        items.append(dict(it, title=title, id="f-" + key))

    chosen = pick(items)
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    def st(i):
        i["status"] = check(i["url"])
        i["checkedAt"] = now
        return i

    with cf.ThreadPoolExecutor(max_workers=12) as ex:
        chosen = list(ex.map(st, chosen))
    chosen = [i for i in chosen if i["status"] != "missing"]

    out = []
    for i in chosen:
        out.append({
            "id": i["id"], "title": i["title"], "provider": i["provider"], "url": i["url"],
            "category": i["_cat"], "audience": i["audience"], "cert": i.get("cert"),
            "lang": i.get("lang", "ar"), "status": i["status"], "checkedAt": i["checkedAt"],
        })

    data = {"generatedAt": now, "source": "free-arabic-courses", "counts": {"total": len(out)}, "items": out}
    new = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else ""
    if new != old:
        open(OUT, "w", encoding="utf-8").write(new)
        print("written", len(out), "courses")
    else:
        print("no change")


if __name__ == "__main__":
    main()
