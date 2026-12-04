// أداة أخبار التعليم: بتجمع عناوين الأخبار من مصادر مقروءة، وبتكتب news.json
// قاعدة أساسية: مفيش خبر من غير عنوان + تاريخ + مصدر + لينك أصلي. لو مصدر مش مقروء بنسجله كـ blocked ومبنخترعش حاجة.
import { writeFile } from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAX_AGE_DAYS = 21;

const SOURCES = [
  { id: 'masrawy', name: 'مصراوي - التعليم', type: 'masrawy', url: 'https://www.masrawy.com/news/education' },
  { id: 'edu-news', name: 'أخبار التعليم', type: 'generic', url: 'https://edu-news.org/' },
  { id: 'taleem-alyoum', name: 'التعليم اليوم', type: 'generic', url: 'https://taleemalyoum.com/' },
  { id: 'eltalim', name: 'بوابة التعليم', type: 'generic', url: 'https://www.eltalim.com/' },
  { id: 'moe', name: 'وزارة التربية والتعليم', type: 'blocked', url: 'https://moe.gov.eg/ar/', note: 'الموقع بيرفض القراءة الآلية (403)' },
  { id: 'gizaedu', name: 'مديرية التربية والتعليم بالجيزة', type: 'blocked', url: 'https://www.gizaedu.net/', note: 'الموقع مفيهوش أخبار، الأخبار على فيسبوك' },
  { id: 'facebook', name: 'صفحات فيسبوك (المديرية والإدارات)', type: 'blocked', url: 'https://www.facebook.com/', note: 'فيسبوك بيرفض القراءة الآلية' }
];

const AR_DATE = /(\d{1,2})\s*[\/\-]\s*(\d{1,2})\s*[\/\-]\s*(\d{4})/;

async function get(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8' }, signal: ctrl.signal, redirect: 'follow' });
    return { ok: r.ok, code: r.status, html: r.ok ? await r.text() : '' };
  } catch (e) {
    return { ok: false, code: 0, html: '', error: String(e.message || e) };
  } finally { clearTimeout(t); }
}

function clean(s) {
  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

function dateFromUrl(u) {
  const m = u.match(/\/(20\d{2})\/(\d{1,2})\/(\d{1,2})\//);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return isNaN(d) ? null : d.toISOString();
}

function absolute(href, base) {
  try { return new URL(href, base).toString(); } catch { return null; }
}

function parseMasrawy(html, base) {
  const out = [];
  const re = /<a[^>]+href="(\/news\/education[^"]*?\/details\/\d{4}\/\d{1,2}\/\d{1,2}\/\d+\/[^"]*)"[^>]*>([\s\S]{0,400}?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const url = absolute(m[1], base);
    const title = clean(m[2]);
    if (!url || title.length < 18) continue;
    // الصورة غالباً قبل اللينك في الكارت نفسه، فبندوّر في آخر 700 حرف قبله
    const before = html.slice(Math.max(0, m.index - 700), m.index);
    const imgs = [...before.matchAll(/<img[^>]+(?:src|data-src)="(https?:\/\/[^"]+\.(?:webp|jpg|jpeg|png)[^"]*)"/g)];
    const img = imgs.length ? imgs[imgs.length - 1][1] : null;
    out.push({ title, url, date: dateFromUrl(url), image: img, excerpt: '' });
  }
  return out;
}

// بنقبل بس لينكات المقالات الحقيقية، مش صفحات الأقسام/القوائم
function looksArticle(u) {
  try {
    const url = new URL(u), p = url.pathname + url.search;
    return /\d{4}-\d{2}-\d{2}/.test(p) || /\/(20\d{2})\//.test(p) || /[?&]p=\d+/.test(p) || /\d{4,}/.test(p);
  } catch { return false; }
}

function parseGeneric(html, base) {
  const out = [];
  const re = /<a[^>]+href="([^"#]+)"[^>]*>([\s\S]{0,500}?)<\/a>/g;
  let m;
  while ((m = re.exec(html))) {
    const url = absolute(m[1], base);
    if (!url || !/^https?:/.test(url)) continue;
    if (!looksArticle(url)) continue;
    const title = clean(m[2]);
    if (title.length < 25 || title.length > 180) continue;
    if (!/[\u0600-\u06FF]/.test(title)) continue;
    const imgMatch = m[2].match(/<img[^>]+(?:src|data-src)="([^"]+)"/);
    const dm = (m[2].match(AR_DATE) || title.match(AR_DATE));
    let date = dateFromUrl(url);
    if (!date && dm) {
      const d = new Date(Date.UTC(+dm[3], +dm[2] - 1, +dm[1]));
      if (!isNaN(d)) date = d.toISOString();
    }
    out.push({ title, url, date, image: imgMatch ? absolute(imgMatch[1], base) : null, excerpt: '' });
  }
  return out;
}

function dedupe(items) {
  const seen = new Set(), out = [];
  for (const it of items) {
    const key = it.url.split('?')[0];
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}

const results = [];
const all = [];

for (const src of SOURCES) {
  if (src.type === 'blocked') { results.push({ ...src, status: 'blocked', count: 0 }); continue; }
  const r = await get(src.url);
  if (!r.ok) {
    results.push({ id: src.id, name: src.name, url: src.url, status: 'unreachable', count: 0, note: 'HTTP ' + r.code });
    continue;
  }
  const items = src.type === 'masrawy' ? parseMasrawy(r.html, src.url) : parseGeneric(r.html, src.url);
  const cutoff = Date.now() - MAX_AGE_DAYS * 86400000;
  const fresh = items.filter(it => !it.date || new Date(it.date).getTime() >= cutoff).slice(0, 25);
  for (const it of fresh) all.push({ ...it, source: src.name, sourceId: src.id });
  results.push({ id: src.id, name: src.name, url: src.url, status: fresh.length ? 'ok' : 'empty', count: fresh.length });
  console.log(src.id + ': ' + fresh.length + ' items');
}

// بنجيب صورة الخبر ووصفه من صفحة الخبر نفسها (og:image / og:description)
async function enrich(items) {
  const targets = items.filter(it => !it.image || !it.excerpt).slice(0, 26);
  for (let i = 0; i < targets.length; i += 5) {
    await Promise.all(targets.slice(i, i + 5).map(async it => {
      const r = await get(it.url);
      if (!r.ok) return;
      const img = r.html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
        || r.html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
      const desc = r.html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{20,300})["']/i)
        || r.html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{20,300})["']/i);
      if (img && !it.image) it.image = absolute(img[1], it.url);
      if (desc && !it.excerpt) it.excerpt = clean(desc[1]).slice(0, 220);
    }));
  }
  return items;
}

let merged = dedupe(all).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 80);
merged = await enrich(merged);
await writeFile('news.json', JSON.stringify({ generatedAt: new Date().toISOString(), sources: results, items: merged }, null, 1) + '\n', 'utf8');
console.log('total items: ' + merged.length);
