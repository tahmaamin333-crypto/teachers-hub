// فحص يومي لروابط الطلاب: بيتأكد إن كل رابط فيديو أو قائمة تشغيل شغال فعلاً،
// وبيجيب عنوان الفيديو وصورته، ويكتب النتيجة في links-status.json
// مفيش أي كلمات سر أو مفاتيح هنا: كله لينكات عامة.
import { readFile, writeFile } from 'node:fs/promises';

const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwRR8-XRQgHnAsUb1vlLPW_Pj9qr7GoD_M-2WFpXbbZyITaouZ_ARN4O_XB3A28Q49LzA/exec';
const OUT = 'links-status.json';
const UA = 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36';
const BLOCKED_BUT_ALIVE = new Set([401, 403, 405, 429, 999]);

function classify(url) {
  const u = String(url || '');
  const vid = u.match(/(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/)([\w-]{11})/);
  if (vid) return { kind: 'video', id: vid[1] };
  const list = u.match(/[?&]list=([\w-]+)/);
  if (list && /youtube\.com/.test(u)) return { kind: 'playlist', id: list[1] };
  return { kind: 'other', id: null };
}

async function fetchWithTimeout(url, method, ms, accept) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      method, redirect: 'follow', signal: ctrl.signal,
      headers: { 'user-agent': UA, 'accept': accept || 'text/html,application/xhtml+xml,*/*', 'accept-language': 'ar,en;q=0.8' }
    });
  } catch { return null; } finally { clearTimeout(t); }
}

async function checkVideo(id) {
  const url = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id);
  const r = await fetchWithTimeout(url, 'GET', 15000, 'application/json');
  if (!r) return { ok: false, code: 0, note: 'unreachable' };
  if (r.status === 200) {
    try {
      const d = await r.json();
      return { ok: true, code: 200, title: d.title || '', thumb: d.thumbnail_url || ('https://i.ytimg.com/vi/' + id + '/hqdefault.jpg') };
    } catch { return { ok: true, code: 200 }; }
  }
  if (r.status === 404) return { ok: false, code: 404, note: 'not-found' };
  return { ok: false, code: r.status, note: 'not-playable' };
}

async function checkPlaylist(id) {
  const url = 'https://www.youtube.com/feeds/videos.xml?playlist_id=' + encodeURIComponent(id);
  const r = await fetchWithTimeout(url, 'GET', 20000, 'application/xml,text/xml,*/*');
  if (!r) return { ok: false, code: 0, note: 'unreachable' };
  if (r.status !== 200) return { ok: false, code: r.status, note: r.status === 404 ? 'not-found' : 'not-playable' };
  const xml = await r.text();
  const entries = (xml.match(/<entry>/g) || []).length;
  const t = xml.match(/<title>([^<]*)<\/title>/);
  if (!entries) return { ok: false, code: 200, note: 'empty-playlist' };
  const firstVid = xml.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/);
  return { ok: true, code: 200, title: t ? t[1] : '', thumb: firstVid ? ('https://i.ytimg.com/vi/' + firstVid[1] + '/hqdefault.jpg') : '', items: entries };
}

async function checkOther(url) {
  let r = await fetchWithTimeout(url, 'HEAD', 15000);
  let code = r ? r.status : 0;
  if (!(r && code >= 200 && code < 400)) {
    const g = await fetchWithTimeout(url, 'GET', 20000);
    if (g) { r = g; code = g.status; }
  }
  const dead = code === 404 || code === 410;
  const note = dead ? 'not-found' : (code === 0 ? 'unreachable' : (code >= 500 ? 'server-error' : (BLOCKED_BUT_ALIVE.has(code) ? 'bot-block' : '')));
  return { ok: !dead, code, note };
}

async function check(url) {
  const c = classify(url);
  if (c.kind === 'video') { const r = await checkVideo(c.id); return { kind: 'video', ...r }; }
  if (c.kind === 'playlist') { const r = await checkPlaylist(c.id); return { kind: 'playlist', ...r }; }
  const r = await checkOther(url); return { kind: 'other', ...r };
}

async function loadLinks() {
  const r = await fetch(ENDPOINT + '?action=links&_=' + Date.now(), { headers: { 'user-agent': UA } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const rows = await r.json();
  return Array.isArray(rows) ? rows : [];
}

const rows = await loadLinks();
const urls = [...new Set(rows.map(r => String(r.url || '').trim()).filter(u => /^https?:\/\//i.test(u)))];

// كمان روابط links-extra.json: الموقع بقى بيقراها من الريبو، فلازم تتفحص زي روابط الشيت
try {
  const extra = JSON.parse(await readFile('links-extra.json', 'utf8'));
  let added = 0;
  for (const x of (extra.items || [])) {
    const u = String(x.url || '').trim();
    if (/^https?:\/\//i.test(u) && !urls.includes(u)) { urls.push(u); added++; }
  }
  console.log('روابط links-extra.json: ' + added + ' رابط زيادة');
} catch { console.log('مفيش links-extra.json لسه'); }
if (!urls.length) { console.log('مفيش روابط في الشيت دلوقتي. مش هكتب ملف حالة.'); process.exit(0); }

const links = [];
for (let i = 0; i < urls.length; i += 6) {
  const batch = urls.slice(i, i + 6);
  const res = await Promise.all(batch.map(async u => {
    const c = await check(u);
    console.log((c.ok ? 'OK  ' : 'BAD ') + String(c.code).padEnd(4) + c.kind.padEnd(9) + u);
    return { url: u, kind: c.kind, ok: c.ok, code: c.code, title: c.title || '', thumb: c.thumb || '', items: c.items || 0, note: c.note || '', checked: new Date().toISOString() };
  }));
  links.push(...res);
}

// عدّاد التكسّر المتتالي: بنقارن بالملف السابق عشان الرابط اللي يفضل مكسور ٣ تشغيلات ورا بعض يبان لوحده
let prevLinks = [];
try {
  const prev = JSON.parse(await readFile(OUT, 'utf8'));
  if (Array.isArray(prev.links)) prevLinks = prev.links;
} catch { prevLinks = []; }
const prevByUrl = new Map(prevLinks.map(l => [l.url, l]));
for (const l of links) {
  const p = prevByUrl.get(l.url);
  const before = Number((p && p.failStreak) || 0);
  // فشل مؤقت: خنق أو خطأ سيرفر (429/5xx/شبكة) — مش دليل إن الرابط مكسور
  const transient = !l.ok && (l.code === 0 || l.code === 429 || l.code >= 500);
  if (transient && p && p.ok) {
    // نرجّع نتيجة آخر فحص ناجح بدل ما نعلنه مكسور
    l.ok = true;
    l.code = p.code || l.code;
    l.title = p.title || l.title;
    l.thumb = p.thumb || l.thumb;
    l.items = p.items || l.items;
    l.note = 'transient';
    l.failStreak = before;
  } else if (transient) {
    l.ok = true;
    l.note = 'unknown';
    l.failStreak = 0;
  } else {
    l.failStreak = l.ok ? 0 : before + 1;
  }
  l.status = l.ok ? 'شغال' : (l.failStreak >= 3 ? 'محتاج بديل' : 'مكسور');
  if (l.failStreak >= 3) l.needsAlternative = true;
}

const broken = links.filter(l => !l.ok);
const videos = links.filter(l => l.kind !== 'other' && l.ok);
const out = {
  generatedAt: new Date().toISOString(),
  total: links.length,
  okCount: links.length - broken.length,
  brokenCount: broken.length,
  videoCount: videos.length,
  needsAlternativeCount: links.filter(l => l.needsAlternative).length,
  links
};
await writeFile(OUT, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log('اتفحص ' + links.length + ' رابط: فيديو/قائمة شغالة ' + videos.length + '، مكسور ' + broken.length + '، محتاج بديل ' + out.needsAlternativeCount);

// سجل اللي اتشال من الموقع وسببه
for (const l of broken) {
  console.log('مستبعد من الموقع: ' + l.url + ' | ' + l.status + ' | كود ' + l.code + ' | ' + (l.note || 'بدون سبب') + ' | فشل ' + l.failStreak + ' مرة ورا بعض');
}
