# -*- coding: utf-8 -*-
"""تجميع روابط التعلم الجديدة من proposals.json في links-extra.json
عشان الموقع يقراها من الريبو من غير ما يحتاج شيت أو تصريح جوجل جديد.
بيتخطى روابط يوتيوب اللي مش شغالة (oembed بيرجّع 401/404).
"""
import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone

OUT = 'links-extra.json'
MAX_PER_RUN = 300
UA = {'User-Agent': 'links-extra-bot'}


def load(path, default):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def stage_of(g):
    g = g or ''
    if 'إعدادي' in g or 'اعدادي' in g:
        return 'إعدادي'
    if 'الثانوي' in g:
        return 'ثانوي'
    if 'رياض' in g or g.startswith('KG'):
        return 'رياض أطفال'
    return 'ابتدائي'


def yt_ok(url):
    """يرجّع عنوان الفيديو لو شغال، أو None لو مش شغال."""
    try:
        u = 'https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(url, safe='')
        req = urllib.request.Request(u, headers=UA)
        with urllib.request.urlopen(req, timeout=20) as r:
            if r.status == 200:
                d = json.loads(r.read().decode('utf-8'))
                return d.get('title') or ''
    except Exception:
        return None
    return None


def main():
    db = load(OUT, {'generatedAt': None, 'count': 0, 'items': []})
    items = db.get('items') or []
    seen = {x.get('url') for x in items}
    props = (load('proposals.json', {}) or {}).get('proposals') or []

    added = dead = 0
    for p in props:
        if added >= MAX_PER_RUN:
            break
        url = (p.get('url') or '').strip()
        if not url or url in seen:
            continue
        is_yt = 'youtube.com' in url or 'youtu.be' in url
        if is_yt and yt_ok(url) is None:
            dead += 1
            continue
        items.append({
            'stage': stage_of(p.get('grade')),
            'grade': p.get('grade') or '',
            'term': p.get('term') or 'العام',
            'subject': p.get('subject') or '',
            'type': p.get('type') or ('يوتيوب' if is_yt else 'منصة'),
            'name': p.get('title') or '',
            'note': p.get('channel') or '',
            'url': url,
            'checked': datetime.now(timezone.utc).strftime('%Y-%m-%d'),
        })
        seen.add(url)
        added += 1

    db['items'] = items
    db['count'] = len(items)
    db['generatedAt'] = datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    print('added=%d dead=%d total=%d' % (added, dead, db['count']))


if __name__ == '__main__':
    main()
