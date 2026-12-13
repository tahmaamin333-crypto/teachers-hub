// أداة المذكرات والملخصات للطلبة (PDF / Word)
// بتلف على صفحات الصفوف في مواقع المذكرات، بتجيب كل مذكرة مع لينك صفحتها الأصلية،
// بتقرأ من العنوان المرحلة والصف والترم، وبتمنع التكرار. الناتج notes.json للموقع.
// قاعدة: بنحط لينك صفحة المصدر (اللي فيها التحميل)، مش بنستضيف نسخة على السيرفر.
import { writeFile } from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAX_ITEMS = 800;
const MAX_PER_SEED = 80;

// صفحات صفوف متحققة (المرحلة والصف معروفين من العنوان نفسه)
const GRADE_SEEDS = [
  ['https://mozkrat.com/grade/primary-1', 'ابتدائي', 1], ['https://mozkrat.com/grade/primary-2', 'ابتدائي', 2],
  ['https://mozkrat.com/grade/primary-3', 'ابتدائي', 3], ['https://mozkrat.com/grade/primary-4', 'ابتدائي', 4],
  ['https://mozkrat.com/grade/primary-5', 'ابتدائي', 5], ['https://mozkrat.com/grade/primary-6', 'ابتدائي', 6],
  ['https://mozkrat.com/grade/prep-1', 'إعدادي', 1], ['https://mozkrat.com/grade/prep-2', 'إعدادي', 2],
  ['https://mozkrat.com/grade/prep-3', 'إعدادي', 3],
  ['https://mozkrat.com/grade/secondary-1', 'ثانوي', 1], ['https://mozkrat.com/grade/secondary-2', 'ثانوي', 2],
  ['https://mozkrat.com/grade/secondary-3', 'ثانوي', 3]
].map(([url, stage, grade]) => ({ url, stage, grade, note: 'مذكرات - صفحة صف' }));

// صفحات فهارس: بنجمع منها صفحات المذكرات بالكلمات المفتاحية
const INDEX_SEEDS = [
  { url: 'https://mozakira.com/', note: 'مذكرة' },
  { url: 'https://www.zakrooly.com/', note: 'ذاكرولي' },
  { url: 'https://www.ktateeb.com/', note: 'كتاتيب' }
];

const norm = (s) => String(s || '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim().toLowerCase();
const clean = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();

// مفاتيح مُطبَّعة (بعد norm) عشان تتطابق مع النص المطبّع
const ORD = { 'الاول': 1, 'اولي': 1, 'اوله': 1, 'الثاني': 2, 'ثانيه': 2, 'الثالث': 3, 'ثالثه': 3, 'الرابع': 4, 'رابعه': 4, 'الخامس': 5, 'خامسه': 5, 'السادس': 6, 'سادسه': 6 };
const STAGES = [['ابتدائي', 'ابتدائي'], ['اعدادي', 'إعدادي'], ['ثانوي', 'ثانوي']];
const STAGE_RE = /(الابتدائي|الاعدادي|الثانوي)/;

function parseMeta(text) {
  const n = norm(text);
  let stage = '';
  for (const [k, v] of STAGES) if (n.includes(k)) { stage = v; break; }
  if (!stage) { const s = n.match(STAGE_RE); if (s) stage = s[1] === 'الابتدائي' ? 'ابتدائي' : s[1] === 'الاعدادي' ? 'إعدادي' : 'ثانوي'; }
  // الصف: لازم تكون كلمة ترتيب قبلها «الصف» أو بعدها اسم المرحلة — عشان «الترم الأول» ما تتقراش صفًّا
  let grade = 0;
  const gm = n.match(/الصف\s+(الاول|اولي|اوله|الثاني|ثانيه|الثالث|ثالثه|الرابع|رابعه|الخامس|خامسه|السادس|سادسه)/)
    || n.match(/(الاول|اولي|اوله|الثاني|ثانيه|الثالث|ثالثه|الرابع|رابعه|الخامس|خامسه|السادس|سادسه)\s+(الابتدائي|الاعدادي|الثانوي)/);
  if (gm) grade = ORD[gm[1]] || 0;
  let term = 0;
  if (/(الترم|الفصل الدراسي|ترم)\s*(الثاني|٢|2)/.test(n)) term = 2;
  else if (/(الترم|الفصل الدراسي|ترم)\s*(الاول|١|1)/.test(n)) term = 1;
  return { stage, grade, term };
}

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const kindOf = (u) => (/\.pdf(\?|#|$)/i.test(u) ? 'pdf' : /\.docx?(\?|#|$)/i.test(u) ? 'doc' : 'page');

// إعادة محاولة: أي فشل (شبكة أو كود) بيتعاد مرتين بفاصل قصير قبل ما نعتبر المصدر واقف
async function fetchText(url, ms = 20000, tries = 3) {
  let last = { ok: false, status: 0, body: '' };
  for (let i = 0; i < tries; i++) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8' }, redirect: 'follow', signal: c.signal });
      if (r.ok) { clearTimeout(t); const body = await r.text(); return { ok: true, status: r.status, body }; }
      last = { ok: false, status: r.status, body: '' };
      if (i + 1 < tries) { clearTimeout(t); await new Promise(z => setTimeout(z, r.status === 429 ? 6000 : 3000)); continue; }
      return last;
    } catch (e) {
      last = { ok: false, status: 0, body: '', error: String(e.message || e) };
      if (i + 1 < tries) { clearTimeout(t); await new Promise(z => setTimeout(z, 3000)); continue; }
      return last;
    } finally { clearTimeout(t); }
  }
  return last;
}

const seenUrl = new Set(), seenTitle = new Set();
const items = [], sources = [];
const SKIP = /\/(stage|grade|revisions|search|page|tag|category|author|about|contact|privacy|login|register)\b|facebook|twitter|whatsapp|telegram|youtube|instagram|t\.me|#/i;

function add(titleRaw, url, seed) {
  if (!url || !/^https?:/i.test(url)) return false;
  if (SKIP.test(url)) return false;
  let title = clean(titleRaw);
  if (!title || title.length < 8) {
    try { title = decodeURIComponent(url.split('/').pop() || '').replace(/[-_]+/g, ' ').replace(/\.(pdf|docx?)$/i, '').trim(); } catch { title = ''; }
  }
  if (!title || title.length < 8) return false;
  if (!/مذكره|مذكرة|ملخص|مراجعه|مراجعة|تحميل|كتاب|امتحان|نموذج|اجابات|إجابات/.test(title)) return false;
  const meta = parseMeta(title + ' ' + (seed.note || ''));
  const stage = meta.stage || seed.stage || '';
  const grade = meta.grade || seed.grade || 0;
  if (!stage && !grade) return false;
  const key = url.split('#')[0].replace(/\/$/, '');
  const nt = norm(title).slice(0, 90);
  if (seenUrl.has(key) || seenTitle.has(nt)) return false;
  seenUrl.add(key); seenTitle.add(nt);
  items.push({
    title: title.slice(0, 170),
    url,
    kind: kindOf(url),
// بتلف على صفحات الصفوف في مواقع المذكرات، بتجيب كل مذكرة مع لينك صفحتها الأصلية،
// بتقرأ من العنوان المرحلة والصف والترم، وبتمنع التكرار. الناتج notes.json للموقع.
// قاعدة: بنحط لينك صفحة المصدر (اللي فيها التحميل)، مش بنستضيف نسخة على السيرفر.
import { writeFile } from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAX_ITEMS = 800;
const MAX_PER_SEED = 80;

// صفحات صفوف متحققة (المرحلة والصف معروفين من العنوان نفسه)
const GRADE_SEEDS = [
  ['https://mozkrat.com/grade/primary-1', 'ابتدائي', 1], ['https://mozkrat.com/grade/primary-2', 'ابتدائي', 2],
  ['https://mozkrat.com/grade/primary-3', 'ابتدائي', 3], ['https://mozkrat.com/grade/primary-4', 'ابتدائي', 4],
  ['https://mozkrat.com/grade/primary-5', 'ابتدائي', 5], ['https://mozkrat.com/grade/primary-6', 'ابتدائي', 6],
  ['https://mozkrat.com/grade/prep-1', 'إعدادي', 1], ['https://mozkrat.com/grade/prep-2', 'إعدادي', 2],
  ['https://mozkrat.com/grade/prep-3', 'إعدادي', 3],
  ['https://mozkrat.com/grade/secondary-1', 'ثانوي', 1], ['https://mozkrat.com/grade/secondary-2', 'ثانوي', 2],
  ['https://mozkrat.com/grade/secondary-3', 'ثانوي', 3]
].map(([url, stage, grade]) => ({ url, stage, grade, note: 'مذكرات - صفحة صف' }));

// صفحات فهارس: بنجمع منها صفحات المذكرات بالكلمات المفتاحية
const INDEX_SEEDS = [
  { url: 'https://mozakira.com/', note: 'مذكرة' },
  { url: 'https://www.zakrooly.com/', note: 'ذاكرولي' },
  { url: 'https://www.ktateeb.com/', note: 'كتاتيب' }
];

const norm = (s) => String(s || '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim().toLowerCase();
const clean = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();

// مفاتيح مُطبَّعة (بعد norm) عشان تتطابق مع النص المطبّع
const ORD = { 'الاول': 1, 'اولي': 1, 'اوله': 1, 'الثاني': 2, 'ثانيه': 2, 'الثالث': 3, 'ثالثه': 3, 'الرابع': 4, 'رابعه': 4, 'الخامس': 5, 'خامسه': 5, 'السادس': 6, 'سادسه': 6 };
const STAGES = [['ابتدائي', 'ابتدائي'], ['اعدادي', 'إعدادي'], ['ثانوي', 'ثانوي']];
const STAGE_RE = /(الابتدائي|الاعدادي|الثانوي)/;

function parseMeta(text) {
  const n = norm(text);
  let stage = '';
  for (const [k, v] of STAGES) if (n.includes(k)) { stage = v; break; }
  if (!stage) { const s = n.match(STAGE_RE); if (s) stage = s[1] === 'الابتدائي' ? 'ابتدائي' : s[1] === 'الاعدادي' ? 'إعدادي' : 'ثانوي'; }
  // الصف: لازم تكون كلمة ترتيب قبلها «الصف» أو بعدها اسم المرحلة — عشان «الترم الأول» ما تتقراش صفًّا
  let grade = 0;
  const gm = n.match(/الصف\s+(الاول|اولي|اوله|الثاني|ثانيه|الثالث|ثالثه|الرابع|رابعه|الخامس|خامسه|السادس|سادسه)/)
    || n.match(/(الاول|اولي|اوله|الثاني|ثانيه|الثالث|ثالثه|الرابع|رابعه|الخامس|خامسه|السادس|سادسه)\s+(الابتدائي|الاعدادي|الثانوي)/);
  if (gm) grade = ORD[gm[1]] || 0;
  let term = 0;
  if (/(الترم|الفصل الدراسي|ترم)\s*(الثاني|٢|2)/.test(n)) term = 2;
  else if (/(الترم|الفصل الدراسي|ترم)\s*(الاول|١|1)/.test(n)) term = 1;
  return { stage, grade, term };
}

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const kindOf = (u) => (/\.pdf(\?|#|$)/i.test(u) ? 'pdf' : /\.docx?(\?|#|$)/i.test(u) ? 'doc' : 'page');

// إعادة محاولة: أي فشل (شبكة أو كود) بيتعاد مرتين بفاصل قصير قبل ما نعتبر المصدر واقف
async function fetchText(url, ms = 20000, tries = 3) {
  let last = { ok: false, status: 0, body: '' };
  for (let i = 0; i < tries; i++) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8' }, redirect: 'follow', signal: c.signal });
      if (r.ok) { clearTimeout(t); const body = await r.text(); return { ok: true, status: r.status, body }; }
      last = { ok: false, status: r.status, body: '' };
      if (i + 1 < tries) { clearTimeout(t); await new Promise(z => setTimeout(z, r.status === 429 ? 6000 : 3000)); continue; }
      return last;
    } catch (e) {
      last = { ok: false, status: 0, body: '', error: String(e.message || e) };
      if (i + 1 < tries) { clearTimeout(t); await new Promise(z => setTimeout(z, 3000)); continue; }
      return last;
    } finally { clearTimeout(t); }
  }
  return last;
}

const seenUrl = new Set(), seenTitle = new Set();
const items = [], sources = [];
const SKIP = /\/(stage|grade|revisions|search|page|tag|category|author|about|contact|privacy|login|register)\b|facebook|twitter|whatsapp|telegram|youtube|instagram|t\.me|#/i;

function add(titleRaw, url, seed) {
  if (!url || !/^https?:/i.test(url)) return false;
  if (SKIP.test(url)) return false;
  let title = clean(titleRaw);
  if (!title || title.length < 8) {
    try { title = decodeURIComponent(url.split('/').pop() || '').replace(/[-_]+/g, ' ').replace(/\.(pdf|docx?)$/i, '').trim(); } catch { title = ''; }
  }
  if (!title || title.length < 8) return false;
  if (!/مذكره|مذكرة|ملخص|مراجعه|مراجعة|تحميل|كتاب|امتحان|نموذج|اجابات|إجابات/.test(title)) return false;
  const meta = parseMeta(title + ' ' + (seed.note || ''));
  const stage = meta.stage || seed.stage || '';
  const grade = meta.grade || seed.grade || 0;
  if (!stage && !grade) return false;
  const key = url.split('#')[0].replace(/\/$/, '');
  const nt = norm(title).slice(0, 90);
  if (seenUrl.has(key) || seenTitle.has(nt)) return false;
  seenUrl.add(key); seenTitle.add(nt);
  items.push({
    title: title.slice(0, 170),
    url,
    kind: kindOf(url),
    stage, grade, term: meta.term,
    host: hostOf(url),
    source: seed.note || hostOf(seed.url),
    sourceUrl: seed.url,
    trust: 'unofficial'
  });
  return true;
}

function harvest(html, base) {
  const out = [];
  const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,220}?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    let u; try { u = new URL(m[1], base).toString(); } catch { continue; }
    out.push({ url: u, text: clean(m[2]) });
  }
  return out;
}

// mozkrat بتحدد المعدل بقوة: بنقسّم الصفوف على 3 أيام (4 صفحات في اليوم) وننتظر بين الطلبات
const dayIdx = Math.floor(Date.now() / 86400000);
const mozSeeds = GRADE_SEEDS.filter((_, i) => i % 3 === dayIdx % 3);
const seedList = [...mozSeeds, ...INDEX_SEEDS];
console.log(`مصادر النهارده: ${mozSeeds.length} صفحة صفوف (تدوير يومي) + ${INDEX_SEEDS.length} فهارس`);

for (const seed of seedList) {
  const r = await fetchText(seed.url, 20000, 3);
  const wait = Number(process.env.NOTES_WAIT_MS || 0) || (/mozkrat\.com/.test(seed.url) ? 20000 : 2000); // mozkrat بترجع 429 لو اتضربت بسرعة
  if (!r.ok) { sources.push({ url: seed.url, note: seed.note, status: 'unreachable', code: r.status, found: 0 }); console.log(`✗ ${seed.url} (${r.status})`); await new Promise(z => setTimeout(z, wait)); continue; }
  let found = 0;
  for (const a of harvest(r.body, seed.url)) {
    if (found >= MAX_PER_SEED) break;
    if (add(a.text, a.url, seed)) found++;
  }
  sources.push({ url: seed.url, note: seed.note, status: found ? 'ok' : 'empty', code: r.status, found });
  console.log(`${found ? '✓' : '·'} ${seed.url} → ${found}`);
  await new Promise(z => setTimeout(z, wait)); // احترامًا لتحديد المعدل (429)
}

// دمج قائمة متحققة (بيوصلها من رفيق تاني/شات) لو موجودة في الريبو
try {
  const { readFile } = await import('node:fs/promises');
  const extra = JSON.parse(await readFile('notes-extra.json', 'utf8'));
  let added = 0;
  for (const e of (Array.isArray(extra) ? extra : extra.items || [])) {
    if (!e || !e.url || !e.title) continue;
    const meta = parseMeta(e.title);
    const stage = e.stage || meta.stage || '';
    const grade = Number(e.grade) || meta.grade || 0;
    if (!stage && !grade) continue;
    const key = String(e.url).split('#')[0].replace(/\/$/, '');
    const nt = norm(e.title).slice(0, 90);
    if (seenUrl.has(key) || seenTitle.has(nt)) continue;
    seenUrl.add(key); seenTitle.add(nt);
    items.push({ title: String(e.title).slice(0, 170), url: String(e.url), kind: kindOf(String(e.url)), stage, grade, term: Number(e.term) || meta.term, host: hostOf(String(e.url)), source: e.source || 'قائمة متحققة', sourceUrl: e.sourceUrl || '', trust: 'verified' });
    added++;
  }
  if (added) console.log(`+ ${added} من القائمة المتحققة`);
} catch (e) { if (e.code !== 'ENOENT') console.log('notes-extra: ', e.message); }

// دمج مع نسخة اليوم اللي قبله: العنصر القديم بيفضل لو رابطه لسه شغال، وبيتشال بس لو رجع 404 مؤكد
let prevItems = [];
try {
  const { readFile } = await import('node:fs/promises');
  const prev = JSON.parse(await readFile('notes.json', 'utf8'));
  prevItems = Array.isArray(prev.items) ? prev.items : [];
  const candidates = [];
  for (const it of prevItems) {
    if (!it || !it.url || !it.title) continue;
    const key = String(it.url).split('#')[0].replace(/\/$/, '');
    if (seenUrl.has(key) || seenTitle.has(norm(it.title).slice(0, 90))) continue;
    candidates.push(it);
  }
  const alive = [], gone = [];
  const LIMIT = 8;
  for (let i = 0; i < candidates.length; i += LIMIT) {
    const batch = candidates.slice(i, i + LIMIT);
    const res = await Promise.all(batch.map(it => fetchText(it.url, 15000, 1).catch(() => ({ status: 0 }))));
    batch.forEach((it, k) => {
      const st = res[k] && res[k].status;
      if (st === 404 || st === 410) gone.push(it); else alive.push(it);
    });
    await new Promise(z => setTimeout(z, 800));
  }
  let added = 0;
  for (const it of alive) {
    const key = String(it.url).split('#')[0].replace(/\/$/, '');
    const nt = norm(it.title).slice(0, 90);
    if (seenUrl.has(key) || seenTitle.has(nt)) continue;
    seenUrl.add(key); seenTitle.add(nt);
    items.push({ ...it });
    added++;
  }
  console.log(`↺ دمج مع النسخة السابقة: اتضاف ${added}، واتشال ${gone.length} (رابطهم رجع 404)`);
} catch (e) { if (e.code !== 'ENOENT') console.log('merge notes.json: ', e.message); }


// ---- روابط مباشرة: بنحوّل صفحة المذكرة لرابط الملف نفسه لو المصدر بيسمح ----
const NEEDS_CLICK = ['scribd.com', 'fr.scribd.com']; // محتاجة تسجيل/اشتراك، مفيش رابط مباشر

function setDirect(it, url, kind) {
  if (!it.pageUrl) it.pageUrl = it.url; // صفحة المذكرة الأصلية
  it.url = url;
  it.kind = kind || kindOf(url);
  it.direct = true;
}

async function resolveDirect(it) {
  const pageUrl = it.pageUrl || it.url;
  if (NEEDS_CLICK.some(h => String(pageUrl).includes(h))) return false;
  const r = await fetchText(pageUrl, 20000, 2);
  if (!r.ok || !r.body) return false;
  let html = r.body;

  // مذكراتي: صفحة الملف فيها لينك /download/، وصفحة التحميل فيها triggerFinalDownload(<id>, 'الرابط')
  let final = (html.match(/triggerFinalDownload\(\s*\d+\s*,\s*'([^']+)'\s*\)/) || [])[1];
  if (!final) {
    const dlHref = (html.match(/href="(https?:\/\/[^"]+\/download\/[^"]+)"/) || [])[1];
    if (dlHref) {
      const r2 = await fetchText(dlHref.replace(/&amp;/g, '&'), 20000, 1);
      if (r2.ok && r2.body) {
        final = (r2.body.match(/triggerFinalDownload\(\s*\d+\s*,\s*'([^']+)'\s*\)/) || [])[1];
        html = r2.body;
      }
    }
  }
  if (final && /^https?:/i.test(final)) { setDirect(it, final.replace(/&amp;/g, '&'), 'pdf'); return true; }

  // أي رابط جوجل درايف → رابط تحميل مباشر (بيقع لو الحصة اليومية خلصت)
  const dv = html.match(/drive\.google\.com\/file\/d\/([\w-]{10,})/);
  if (dv) { setDirect(it, 'https://drive.google.com/uc?export=download&id=' + dv[1], 'pdf'); return true; }

  // أي رابط ملف مباشر في الصفحة
  const fm = html.match(/href="([^"]+\.(?:pdf|docx?|zip))"/i);
  if (fm) {
    let u = null;
    try { u = new URL(fm[1].replace(/&amp;/g, '&'), pageUrl).toString(); } catch (e) { u = null; }
    if (u) { setDirect(it, u); return true; }
  }
  return false;
}

// روابط مباشرة اتحلّت برا التشغيل (المصدر بيحجب IP السيرفر) ومحفوظة في notes-direct.json
let directMap = {};
try {
  const { readFile } = await import('node:fs/promises');
  directMap = JSON.parse(await readFile('notes-direct.json', 'utf8')) || {};
} catch (e) { if (e.code !== 'ENOENT') console.log('notes-direct: ', e.message); }
{
  let mapped = 0;
  for (const it of items) {
    if (it.direct) continue;
    const u = directMap[String(it.pageUrl || it.url)];
    if (u && /^https?:/i.test(u)) { setDirect(it, u, 'pdf'); mapped++; }
  }
  if (mapped) console.log('↧ روابط مباشرة من notes-direct.json: ' + mapped);
}

// احتفظ بالرابط المباشر اللي اتحل قبل كده (المصدر ساعات بيحجب تشغيل جديد، فمش عايزينه يضيع)
{
  let kept = 0;
  const prevDirect = new Map();
  for (const it of prevItems) {
    if (it && it.direct && it.url && it.title) prevDirect.set(norm(it.title).slice(0, 90), it);
  }
  for (const it of items) {
    if (it.direct) continue;
    const p = prevDirect.get(norm(it.title).slice(0, 90));
    if (p && /^https?:/i.test(p.url)) {
      it.pageUrl = it.pageUrl || p.pageUrl || it.url;
      it.url = p.url; it.kind = p.kind || 'pdf'; it.direct = true; kept++;
    }
  }
  if (kept) console.log('♻ روابط مباشرة محفوظة من التشغيل السابق: ' + kept);
}

// تحويل صفحات المذكرات لروابط ملفات مباشرة (للمصادر اللي بتسمح بده)
const RESOLVE_MAX = Number(process.env.NOTES_RESOLVE_MAX || 160);
{
  const pending = items.filter(it => !it.direct && it.kind === 'page');
  let tried = 0, resolved = 0;
  for (const it of pending) {
    if (tried >= RESOLVE_MAX) break;
    tried++;
    try { if (await resolveDirect(it)) resolved++; } catch (e) {}
    await new Promise(z => setTimeout(z, /mozkrat\.com/.test(it.pageUrl || it.url) ? 7000 : 900));
  }
  if (tried) console.log('↧ روابط مباشرة: ' + resolved + ' من ' + tried + ' صفحة');
}

const stOrder = { 'ابتدائي': 1, 'إعدادي': 2, 'ثانوي': 3 };
items.sort((a, b) => (stOrder[a.stage] - stOrder[b.stage]) || (a.grade - b.grade) || (a.term - b.term) || a.title.localeCompare(b.title));

const byStage = {};
for (const it of items) {
  const s = it.stage || 'غير محدد';
  byStage[s] = byStage[s] || { total: 0, grades: {} };
  byStage[s].total++;
  const g = it.grade ? String(it.grade) : '?';
  byStage[s].grades[g] = (byStage[s].grades[g] || 0) + 1;
}

const out = {
  generatedAt: new Date().toISOString(),
  note: 'مذكرات وملخصات ومراجعات للطلبة. كل مذكرة بتفتح على صفحتها عند المصدر الأصلي، والموقع مش بيستضيف نسخة منها.',
  total: Math.min(items.length, MAX_ITEMS),
  byStage,
  sources: sources.map(s => ({ url: s.url, note: s.note, status: s.status, found: s.found })),
  items: items.slice(0, MAX_ITEMS)
};

await writeFile('notes.json', JSON.stringify(out, null, 1), 'utf8');
console.log(`notes.json → ${out.items.length} مذكرة`);

const SYNC = process.env.NOTES_SYNC_URL;
if (SYNC) {
  try {
    const r = await fetch(SYNC, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'notesSync', generatedAt: out.generatedAt, items: out.items }) });
    console.log('sheet sync:', r.status, (await r.text()).slice(0, 140));
  } catch (e) { console.log('sheet sync failed:', e.message); }
}
