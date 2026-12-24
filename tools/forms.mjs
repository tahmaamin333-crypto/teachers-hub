// أداة النماذج الحكومية الجاهزة للطباعة (PDF)
// بتلف على صفحات مصادر معروفة (رسمية وأقل رسمية)، بتجيب روابط PDF، بتتأكد إن الرابط شغال،
// بتنضّف التكرار، بتصنّف بالأقسام، وبتكتب forms.json اللي الموقع بيقراه.
// قواعد: مبنخترعش نموذج، ومبنستضيفش نسخة — بنحط لينك المصدر زي ما هو، وبنوضّح مستوى الثقة.
import { writeFile } from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAX_ITEMS = 300;
const MAX_PER_SOURCE = 60;

// مصادر رسمية: gov.eg / edu.eg
const TRUSTED = ['gov.eg', 'edu.eg', 'moe.gov.eg', 'emis.gov.eg', 'azhar.eg'];

// صفحات فيها نماذج — كلها متأكد منها يدويًا (اللي بيتقفل بيتسجل كـ unreachable في forms.json)
const SEEDS = [
  { url: 'http://giza.gov.eg/Models/Education.aspx', note: 'مديرية التربية والتعليم بالجيزة - نماذج الخدمات' },
  { url: 'http://www.northsinai.gov.eg/moderyat/Lists/List2/AllItems.aspx', note: 'مديرية التربية والتعليم بشمال سيناء' },
  { url: 'http://www.alexandria.gov.eg/Government/moderyat/education/DocLib/Forms/AllItems.aspx', note: 'مديرية التربية والتعليم بالإسكندرية' },
  { url: 'https://www.asu.edu.eg/ar/224/page/forms', note: 'جامعة عين شمس - نماذج واستمارات' },
  { url: 'https://moe.gov.eg/ar/models2025/', note: 'وزارة التربية والتعليم - النماذج الرسمية' },
  { url: 'https://assiut4tdc.freevar.com/Pages/Paper_forms.htm', note: 'نماذج ورقية - أسيوط' },
  { url: 'https://wiki.ma/2023/03/09/%d8%ac%d9%85%d9%8a%d8%b9-%d9%86%d9%85%d8%a7%d8%b0%d8%ac-%d8%a7%d9%84%d8%b7%d9%84%d8%a8%d8%a7%d8%aa-%d9%88%d8%a7%d9%84%d9%85%d8%b1%d8%a7%d8%b3%d9%84%d8%a7%d8%aa-%d8%a7%d9%84%d8%a5%d8%af%d8%a7%d8%b1/', note: 'نماذج الطلبات والمراسلات الإدارية' },
  { url: 'https://fymedu.online/FilesAndForms.php', note: 'مديرية التربية والتعليم بالفيوم - ملفات ونماذج' },
  { url: 'http://www.benisuef.gov.eg/DocLib9/Forms/AllItems.aspx', note: 'مديرية التربية والتعليم ببني سويف - نماذج الخدمات' },
  { url: 'http://www.monofeya.gov.eg/HaykalTanzemy/moderity/education/khadamat/Lists/List/AllItems.aspx', note: 'مديرية التربية والتعليم بالمنوفية - نماذج الخدمات' }
];

const CATS = [
  { id: 'leave', name: 'إجازات وأذونات', kw: ['اجاز', 'اذن', 'غياب', 'انقطاع', 'اعتذار'] },
  { id: 'mission', name: 'مأموريات وانتقالات', kw: ['ماموري', 'انتقال', 'نقل', 'تكليف', 'انتداب'] },
  { id: 'form170', name: 'استمارات 170 والدرجات', kw: ['170', 'استمار', 'درجات', 'رصد', 'كنترول', 'امتحان', 'لجنه خاصه'] },
  { id: 'stores', name: 'مخازن وعهدة ومشتريات', kw: ['مخزن', 'مخازن', 'عهده', 'مشتريات', 'صرف', 'ارصده', 'جرد', 'بدل نقدي'] },
  { id: 'students', name: 'طلاب وقيد وتحويلات', kw: ['طالب', 'طلاب', 'قيد', 'شهاده', 'بيان', 'تحويل', 'التحاق', 'منازل', 'تربيه خاصه', 'رياض الاطفال', 'محو الاميه', 'تامين', 'اعانه', 'علاج'] },
  { id: 'admin', name: 'إدارية ومراسلات', kw: ['طلب', 'مراسل', 'خطاب', 'مذكره', 'قرار', 'تعميم', 'اقرار', 'محضر', 'صيانه', 'تطوير', 'مدرسه'] },
  { id: 'finance', name: 'مالية وحوافز', kw: ['حافز', 'مكافاه', 'راتب', 'مرتب', 'مالي', 'ميزانيه'] }
];

// أسماء ملفات لاتينية شائعة على صفحات النماذج
const LATIN = {
  badal_naqdy: 'نموذج بدل نقدي', social_eqrar: 'إقرار اجتماعي', follw_form: 'استمارة متابعة',
  holiday1: 'نموذج طلب إجازة', azhar: 'نموذج التحويل من الأزهر', leave: 'نموذج طلب إجازة',
  mission: 'نموذج مأمورية', form170: 'استمارة 170', store: 'نموذج مخزن', storeform: 'نموذج مخزن'
};

const AR = /[\u0600-\u06FF]/;
const norm = (s) => String(s || '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim().toLowerCase();
const clean = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const trustOf = (u) => { const h = hostOf(u); return (h && TRUSTED.some(t => h === t || h.endsWith('.' + t))) ? 'official' : 'unofficial'; };
const catOf = (text) => { const n = norm(text); for (const c of CATS) if (c.kw.some(k => n.includes(norm(k)))) return c; return null; };
const isPdf = (u) => /\.pdf(\?|#|$)/i.test(u);
const FORMISH = /نموذج|استمار|طلب|بيان|اقرار|محضر|مذكره|خطاب|مراسل|اجاز|ماموري|درجات|شهاده/;

async function fetchText(url, ms = 20000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8' }, redirect: 'follow', signal: c.signal });
    return { ok: r.ok, status: r.status, body: r.ok ? await r.text() : '' };
  } catch (e) { return { ok: false, status: 0, body: '', error: String(e.message || e) }; }
  finally { clearTimeout(t); }
}

// تأكيد إن الرابط PDF فعلاً وشغال
async function checkPdf(url) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: c.signal });
    if (!r.ok) return { ok: false, code: r.status };
    const type = (r.headers.get('content-type') || '').toLowerCase();
    if (type.includes('pdf')) { r.body?.cancel?.(); return { ok: true }; }
    const buf = new Uint8Array(await (await r.arrayBuffer()).slice(0, 5));
    const magic = String.fromCharCode(...buf);
    return { ok: magic.startsWith('%PDF'), code: r.status };
  } catch { return { ok: false, code: 0 }; }
  finally { clearTimeout(t); }
}

const seenUrl = new Set(), seenTitle = new Set();
const items = [], sources = [];

function consider(rawTitle, url, sourceName, sourceUrl, extra = '') {
  const title0 = clean(rawTitle);
  let title = title0;
  if (!AR.test(title) || title.length < 6) {
    const file = decodeURIComponent(url.split('/').pop() || '').replace(/\.pdf$/i, '').toLowerCase();
    title = LATIN[file] || LATIN[file.replace(/[^a-z0-9]/g, '')] || '';
    if (!title) {
      const fromUrl = decodeURIComponent(url.split('/').pop() || '').replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
      title = AR.test(fromUrl) ? fromUrl : '';
    }
  }
  if (!title || title.length < 5) return null;
  if (!FORMISH.test(norm(title)) && !catOf(title)) return null;
  const key = url.split('#')[0].replace(/\/$/, '');
  const nt = norm(title).slice(0, 80);
  if (seenUrl.has(key)) return null;
  if (seenTitle.has(nt)) return null;
  seenUrl.add(key); seenTitle.add(nt);
  const cat = catOf(title + ' ' + extra);
  return {
    title: title.slice(0, 150),
    url,
    cat: cat ? cat.id : 'other',
    catName: cat ? cat.name : 'نماذج أخرى',
    trust: trustOf(url),
    host: hostOf(url),
    source: sourceName,
    sourceUrl
  };
}

for (const seed of SEEDS) {
  const r = await fetchText(seed.url);
  if (!r.ok) { sources.push({ ...seed, status: 'unreachable', code: r.status, found: 0 }); console.log(`✗ ${seed.url} (${r.status})`); continue; }
  const base = seed.url;
  const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,400}?)<\/a>/gi;
  let m, found = 0;
  const follow = new Set();
  while ((m = re.exec(r.body))) {
    let url; try { url = new URL(m[1], base).toString(); } catch { continue; }
    if (!/^https?:/i.test(url)) continue;
    const text = clean(m[2]);
    if (isPdf(url)) {
      const it = consider(text, url, seed.note, seed.url);
      if (it && found < MAX_PER_SOURCE) { items.push(it); found++; }
    } else if (text && FORMISH.test(norm(text)) && follow.size < 6) {
      follow.add(url);
    }
  }
  // مستوى واحد جوه صفحة النموذج
  for (const f of follow) {
    const fr = await fetchText(f, 15000);
    if (!fr.ok) continue;
    const re2 = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,400}?)<\/a>/gi;
    let m2;
    while ((m2 = re2.exec(fr.body))) {
      let u2; try { u2 = new URL(m2[1], f).toString(); } catch { continue; }
      if (!isPdf(u2)) continue;
      const it = consider(clean(m2[2]), u2, seed.note, seed.url);
      if (it && found < MAX_PER_SOURCE) { items.push(it); found++; }
    }
  }
  sources.push({ ...seed, status: found ? 'ok' : 'empty', code: r.status, found });
  console.log(`${found ? '✓' : '·'} ${seed.url} → ${found}`);
}

// تأكيد الروابط (بالتوازي، دفعات)
const verified = [];
const batch = 8;
for (let i = 0; i < items.length; i += batch) {
  const slice = items.slice(i, i + batch);
  const res = await Promise.all(slice.map(it => checkPdf(it.url)));
  slice.forEach((it, j) => { if (res[j].ok) verified.push(it); });
}
const dead = items.length - verified.length;

const order = { official: 0, unofficial: 1 };
verified.sort((a, b) => (order[a.trust] - order[b.trust]) || a.cat.localeCompare(b.cat) || a.title.localeCompare(b.title));

const byCat = {};
for (const it of verified) byCat[it.cat] = (byCat[it.cat] || 0) + 1;

const out = {
  generatedAt: new Date().toISOString(),
  note: 'نماذج PDF جاهزة للطباعة. «رسمي» = موقع حكومي/تعليمي (gov.eg أو edu.eg)، «غير رسمي» = موقع آخر. الموقع بيفتح رابط المصدر ومش بيستضيف نسخة.',
  total: Math.min(verified.length, MAX_ITEMS),
  dead,
  cats: CATS.map(c => ({ id: c.id, name: c.name, count: byCat[c.id] || 0 }))
    .concat([{ id: 'other', name: 'نماذج أخرى', count: byCat.other || 0 }])
    .filter(c => c.count > 0),
  sources: sources.map(s => ({ url: s.url, note: s.note, status: s.status, found: s.found })),
  items: verified.slice(0, MAX_ITEMS)
};

await writeFile('forms.json', JSON.stringify(out, null, 1), 'utf8');
console.log(`forms.json → ${out.items.length} نموذج (رسمي ${verified.filter(i => i.trust === 'official').length})، روابط ميتة ${dead}`);

// مزامنة مع شيت جوجل لو الإعداد موجود
const SYNC = process.env.FORMS_SYNC_URL;
if (SYNC) {
  try {
    const r = await fetch(SYNC, {
      method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'formsSync', generatedAt: out.generatedAt, cats: out.cats, items: out.items })
    });
    console.log('sheet sync:', r.status, (await r.text()).slice(0, 160));
  } catch (e) { console.log('sheet sync failed:', e.message); }
}
// أداة النماذج الحكومية الجاهزة للطباعة (PDF)
// بتلف على صفحات مصادر معروفة (رسمية وأقل رسمية)، بتجيب روابط PDF، بتتأكد إن الرابط شغال،
// بتنضّف التكرار، بتصنّف بالأقسام، وبتكتب forms.json اللي الموقع بيقراه.
// قواعد: مبنخترعش نموذج، ومبنستضيفش نسخة — بنحط لينك المصدر زي ما هو، وبنوضّح مستوى الثقة.
import { writeFile } from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const MAX_ITEMS = 300;
const MAX_PER_SOURCE = 60;

// مصادر رسمية: gov.eg / edu.eg
const TRUSTED = ['gov.eg', 'edu.eg', 'moe.gov.eg', 'emis.gov.eg', 'azhar.eg'];

// صفحات فيها نماذج — كلها متأكد منها يدويًا (اللي بيتقفل بيتسجل كـ unreachable في forms.json)
const SEEDS = [
  { url: 'http://giza.gov.eg/Models/Education.aspx', note: 'مديرية التربية والتعليم بالجيزة - نماذج الخدمات' },
  { url: 'http://www.northsinai.gov.eg/moderyat/Lists/List2/AllItems.aspx', note: 'مديرية التربية والتعليم بشمال سيناء' },
  { url: 'http://www.alexandria.gov.eg/Government/moderyat/education/DocLib/Forms/AllItems.aspx', note: 'مديرية التربية والتعليم بالإسكندرية' },
  { url: 'https://www.asu.edu.eg/ar/224/page/forms', note: 'جامعة عين شمس - نماذج واستمارات' },
  { url: 'https://moe.gov.eg/ar/models2025/', note: 'وزارة التربية والتعليم - النماذج الرسمية' },
  { url: 'https://assiut4tdc.freevar.com/Pages/Paper_forms.htm', note: 'نماذج ورقية - أسيوط' },
  { url: 'https://wiki.ma/2023/03/09/%d8%ac%d9%85%d9%8a%d8%b9-%d9%86%d9%85%d8%a7%d8%b0%d8%ac-%d8%a7%d9%84%d8%b7%d9%84%d8%a8%d8%a7%d8%aa-%d9%88%d8%a7%d9%84%d9%85%d8%b1%d8%a7%d8%b3%d9%84%d8%a7%d8%aa-%d8%a7%d9%84%d8%a5%d8%af%d8%a7%d8%b1/', note: 'نماذج الطلبات والمراسلات الإدارية' },
  { url: 'https://fymedu.online/FilesAndForms.php', note: 'مديرية التربية والتعليم بالفيوم - ملفات ونماذج' },
  { url: 'http://www.benisuef.gov.eg/DocLib9/Forms/AllItems.aspx', note: 'مديرية التربية والتعليم ببني سويف - نماذج الخدمات' },
  { url: 'http://www.monofeya.gov.eg/HaykalTanzemy/moderity/education/khadamat/Lists/List/AllItems.aspx', note: 'مديرية التربية والتعليم بالمنوفية - نماذج الخدمات' }
];

const CATS = [
  { id: 'leave', name: 'إجازات وأذونات', kw: ['اجاز', 'اذن', 'غياب', 'انقطاع', 'اعتذار'] },
  { id: 'mission', name: 'مأموريات وانتقالات', kw: ['ماموري', 'انتقال', 'نقل', 'تكليف', 'انتداب'] },
  { id: 'form170', name: 'استمارات 170 والدرجات', kw: ['170', 'استمار', 'درجات', 'رصد', 'كنترول', 'امتحان', 'لجنه خاصه'] },
  { id: 'stores', name: 'مخازن وعهدة ومشتريات', kw: ['مخزن', 'مخازن', 'عهده', 'مشتريات', 'صرف', 'ارصده', 'جرد', 'بدل نقدي'] },
  { id: 'students', name: 'طلاب وقيد وتحويلات', kw: ['طالب', 'طلاب', 'قيد', 'شهاده', 'بيان', 'تحويل', 'التحاق', 'منازل', 'تربيه خاصه', 'رياض الاطفال', 'محو الاميه', 'تامين', 'اعانه', 'علاج'] },
  { id: 'admin', name: 'إدارية ومراسلات', kw: ['طلب', 'مراسل', 'خطاب', 'مذكره', 'قرار', 'تعميم', 'اقرار', 'محضر', 'صيانه', 'تطوير', 'مدرسه'] },
  { id: 'finance', name: 'مالية وحوافز', kw: ['حافز', 'مكافاه', 'راتب', 'مرتب', 'مالي', 'ميزانيه'] }
];

// أسماء ملفات لاتينية شائعة على صفحات النماذج
const LATIN = {
  badal_naqdy: 'نموذج بدل نقدي', social_eqrar: 'إقرار اجتماعي', follw_form: 'استمارة متابعة',
  holiday1: 'نموذج طلب إجازة', azhar: 'نموذج التحويل من الأزهر', leave: 'نموذج طلب إجازة',
  mission: 'نموذج مأمورية', form170: 'استمارة 170', store: 'نموذج مخزن', storeform: 'نموذج مخزن'
};

const AR = /[\u0600-\u06FF]/;
const norm = (s) => String(s || '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim().toLowerCase();
const clean = (s) => String(s || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"').replace(/&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const trustOf = (u) => { const h = hostOf(u); return (h && TRUSTED.some(t => h === t || h.endsWith('.' + t))) ? 'official' : 'unofficial'; };
const catOf = (text) => { const n = norm(text); for (const c of CATS) if (c.kw.some(k => n.includes(norm(k)))) return c; return null; };
const isPdf = (u) => /\.pdf(\?|#|$)/i.test(u);
const FORMISH = /نموذج|استمار|طلب|بيان|اقرار|محضر|مذكره|خطاب|مراسل|اجاز|ماموري|درجات|شهاده/;

async function fetchText(url, ms = 20000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8' }, redirect: 'follow', signal: c.signal });
    return { ok: r.ok, status: r.status, body: r.ok ? await r.text() : '' };
  } catch (e) { return { ok: false, status: 0, body: '', error: String(e.message || e) }; }
  finally { clearTimeout(t); }
}

// تأكيد إن الرابط PDF فعلاً وشغال
async function checkPdf(url) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow', signal: c.signal });
    if (!r.ok) return { ok: false, code: r.status };
    const type = (r.headers.get('content-type') || '').toLowerCase();
    if (type.includes('pdf')) { r.body?.cancel?.(); return { ok: true }; }
    const buf = new Uint8Array(await (await r.arrayBuffer()).slice(0, 5));
    const magic = String.fromCharCode(...buf);
    return { ok: magic.startsWith('%PDF'), code: r.status };
  } catch { return { ok: false, code: 0 }; }
  finally { clearTimeout(t); }
}

const seenUrl = new Set(), seenTitle = new Set();
const items = [], sources = [];

function consider(rawTitle, url, sourceName, sourceUrl, extra = '') {
  const title0 = clean(rawTitle);
  let title = title0;
  if (!AR.test(title) || title.length < 6) {
    const file = decodeURIComponent(url.split('/').pop() || '').replace(/\.pdf$/i, '').toLowerCase();
    title = LATIN[file] || LATIN[file.replace(/[^a-z0-9]/g, '')] || '';
    if (!title) {
      const fromUrl = decodeURIComponent(url.split('/').pop() || '').replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ');
      title = AR.test(fromUrl) ? fromUrl : '';
    }
  }
  if (!title || title.length < 5) return null;
  if (!FORMISH.test(norm(title)) && !catOf(title)) return null;
  const key = url.split('#')[0].replace(/\/$/, '');
  const nt = norm(title).slice(0, 80);
  if (seenUrl.has(key)) return null;
  if (seenTitle.has(nt)) return null;
  seenUrl.add(key); seenTitle.add(nt);
  const cat = catOf(title + ' ' + extra);
  return {
    title: title.slice(0, 150),
    url,
    cat: cat ? cat.id : 'other',
    catName: cat ? cat.name : 'نماذج أخرى',
    trust: trustOf(url),
    host: hostOf(url),
    source: sourceName,
    sourceUrl
  };
}

for (const seed of SEEDS) {
  const r = await fetchText(seed.url);
  if (!r.ok) { sources.push({ ...seed, status: 'unreachable', code: r.status, found: 0 }); console.log(`✗ ${seed.url} (${r.status})`); continue; }
  const base = seed.url;
  const re = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,400}?)<\/a>/gi;
  let m, found = 0;
  const follow = new Set();
  while ((m = re.exec(r.body))) {
    let url; try { url = new URL(m[1], base).toString(); } catch { continue; }
    if (!/^https?:/i.test(url)) continue;
    const text = clean(m[2]);
    if (isPdf(url)) {
      const it = consider(text, url, seed.note, seed.url);
      if (it && found < MAX_PER_SOURCE) { items.push(it); found++; }
    } else if (text && FORMISH.test(norm(text)) && follow.size < 6) {
      follow.add(url);
    }
  }
  // مستوى واحد جوه صفحة النموذج
  for (const f of follow) {
    const fr = await fetchText(f, 15000);
    if (!fr.ok) continue;
    const re2 = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]{0,400}?)<\/a>/gi;
    let m2;
    while ((m2 = re2.exec(fr.body))) {
      let u2; try { u2 = new URL(m2[1], f).toString(); } catch { continue; }
      if (!isPdf(u2)) continue;
      const it = consider(clean(m2[2]), u2, seed.note, seed.url);
      if (it && found < MAX_PER_SOURCE) { items.push(it); found++; }
    }
  }
  sources.push({ ...seed, status: found ? 'ok' : 'empty', code: r.status, found });
  console.log(`${found ? '✓' : '·'} ${seed.url} → ${found}`);
}

// تأكيد الروابط (بالتوازي، دفعات)
const verified = [];
const batch = 8;
for (let i = 0; i < items.length; i += batch) {
  const slice = items.slice(i, i + batch);
  const res = await Promise.all(slice.map(it => checkPdf(it.url)));
  slice.forEach((it, j) => { if (res[j].ok) verified.push(it); });
}
const dead = items.length - verified.length;

const order = { official: 0, unofficial: 1 };
verified.sort((a, b) => (order[a.trust] - order[b.trust]) || a.cat.localeCompare(b.cat) || a.title.localeCompare(b.title));

const byCat = {};
for (const it of verified) byCat[it.cat] = (byCat[it.cat] || 0) + 1;

const out = {
  generatedAt: new Date().toISOString(),
  note: 'نماذج PDF جاهزة للطباعة. «رسمي» = موقع حكومي/تعليمي (gov.eg أو edu.eg)، «غير رسمي» = موقع آخر. الموقع بيفتح رابط المصدر ومش بيستضيف نسخة.',
  total: Math.min(verified.length, MAX_ITEMS),
  dead,
  cats: CATS.map(c => ({ id: c.id, name: c.name, count: byCat[c.id] || 0 }))
    .concat([{ id: 'other', name: 'نماذج أخرى', count: byCat.other || 0 }])
    .filter(c => c.count > 0),
  sources: sources.map(s => ({ url: s.url, note: s.note, status: s.status, found: s.found })),
  items: verified.slice(0, MAX_ITEMS)
};

await writeFile('forms.json', JSON.stringify(out, null, 1), 'utf8');
console.log(`forms.json → ${out.items.length} نموذج (رسمي ${verified.filter(i => i.trust === 'official').length})، روابط ميتة ${dead}`);

// مزامنة مع شيت جوجل لو الإعداد موجود
const SYNC = process.env.FORMS_SYNC_URL;
if (SYNC) {
  try {
    const r = await fetch(SYNC, {
      method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'formsSync', generatedAt: out.generatedAt, cats: out.cats, items: out.items })
    });
    console.log('sheet sync:', r.status, (await r.text()).slice(0, 160));
  } catch (e) { console.log('sheet sync failed:', e.message); }
}
