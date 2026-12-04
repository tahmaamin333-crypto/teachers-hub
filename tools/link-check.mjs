// فحص يومي لروابط الطلاب: بيقرأ الروابط من سيرفر الموقع، يفتح كل رابط، ويكتب النتيجة في links-status.json
// مفيش أي كلمات سر أو مفاتيح هنا: الشغل كله على لينكات عامة.
import { writeFile } from 'node:fs/promises';

const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwRR8-XRQgHnAsUb1vlLPW_Pj9qr7GoD_M-2WFpXbbZyITaouZ_ARN4O_XB3A28Q49LzA/exec';
const OUT = 'links-status.json';
const UA = 'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36';

// 403/405/429/999 معناها الموقع شغال بس بيرفض البوت، مش رابط مكسور
const BLOCKED_BUT_ALIVE = new Set([401, 403, 405, 429, 999]);

async function fetchWithTimeout(url, method, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      method,
      redirect: 'follow',
      signal: ctrl.signal,
      headers: { 'user-agent': UA, 'accept': 'text/html,application/xhtml+xml,*/*' }
    });
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function check(url) {
  let r = await fetchWithTimeout(url, 'HEAD', 15000);
  let code = r ? r.status : 0;
  if (!(r && code >= 200 && code < 400)) {
    const g = await fetchWithTimeout(url, 'GET', 20000);
    if (g) { r = g; code = g.status; }
    else if (r) { /* احتفظ بكود HEAD */ }
  }
  // بنخفي الرابط بس لو السيرفر قال إن الصفحة مش موجودة (404/410).
  // أي فشل تاني (5xx أو الشبكة أو الدومين مش متاح من شبكة جيت هاب زي مواقع الوزارة)
  // بيتسجّل كـ unreachable ويفضل ظاهر للطلاب، عشان مواقع الحكومة بتمنع شبكات مراكز البيانات.
  const dead = code === 404 || code === 410;
  const ok = !dead;
  const note = dead ? 'not-found' : (code === 0 ? 'unreachable' : (code >= 500 ? 'server-error' : (BLOCKED_BUT_ALIVE.has(code) ? 'bot-block' : '')));
  return { ok, code, note };
}

function loadLinks() {
  return fetch(ENDPOINT + '?action=links&_=' + Date.now(), { headers: { 'user-agent': UA } })
    .then(r => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
    .then(rows => Array.isArray(rows) ? rows : [])
    .then(rows => [...new Set(rows.map(r => String(r.url || '').trim()).filter(u => /^https?:\/\//i.test(u)))]);
}

const urls = await loadLinks();
if (!urls.length) {
  console.log('مفيش روابط في الشيت دلوقتي. مش هكتب ملف حالة.');
  process.exit(0);
}

const links = [];
for (let i = 0; i < urls.length; i += 6) {
  const batch = urls.slice(i, i + 6);
  const res = await Promise.all(batch.map(async u => {
    const c = await check(u);
    console.log((c.ok ? 'OK  ' : 'BAD ') + c.code + ' ' + u);
    return { url: u, ok: c.ok, code: c.code, note: c.note || '', checked: new Date().toISOString() };
  }));
  links.push(...res);
}

const broken = links.filter(l => !l.ok);
const out = {
  generatedAt: new Date().toISOString(),
  total: links.length,
  okCount: links.length - broken.length,
  brokenCount: broken.length,
  links
};
await writeFile(OUT, JSON.stringify(out, null, 1) + '\n', 'utf8');
console.log('اتفحص ' + links.length + ' رابط، مكسور ' + broken.length);
