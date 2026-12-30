// يجيب آخر منشورات صفحات العلاقات العامة على فيسبوك من غير تسجيل دخول ومن غير أي كوكيز.
// الطريق: متصفح كروم مجهول (headless) بيقرأ اللي الصفحة بتعرضه للزوار، وبعدين يستخرج المنشورات.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const MAX_POSTS = Math.min(Number(process.env.MAX_POSTS || 4), 4);
const OUT = process.env.OUT_JSON || 'public-relations.json';
const IMG_DIR = process.env.IMG_DIR || 'pr-images';
const PORT = 9300 + Math.floor(Math.random() * 400);
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log('[pr-news]', ...a);

// الترتيب مهم: صفحة الإدارة الأول وبعدها المديرية.
const PAGES = [
  { id: process.env.FB_PAGE_ID || '100036605847151', short: 'العلاقات العامة',
    name: process.env.FB_PAGE_NAME || 'ادارة العلاقات العامه بادارة العياط' },
  { id: process.env.FB_DIR_ID || '100064357075239', short: 'المديرية',
    name: 'العلاقات العامة والإعلام بمديرية التربية والتعليم بالجيزة' }
].map(p => ({ ...p, url: `https://www.facebook.com/profile.php?id=${p.id}` }));

function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']) {
    const r = spawnSync('which', [c]);
    if (r.status === 0 && r.stdout) return String(r.stdout).trim();
  }
  return 'google-chrome';
}
const CHROME = findChrome();

const extractExpr = pageId => `(() => {
  const PAGE_ID = ${JSON.stringify(pageId)};
  const tmap = {};
  const re = /"creation_time":(\\d{9,11})[\\s\\S]{0,1500}?"url":"(https:\\\\\\/\\\\\\/www\\.facebook\\.com\\\\\\/(?:permalink\\.php\\?story_fbid=|reel\\/|[\\w.\\-]+\\/posts\\/)[^"]+)"/g;
  for (const s of document.querySelectorAll('script[type="application/json"]')) {
    const txt = s.textContent || '';
    if (txt.indexOf('creation_time') < 0) continue;
    let m; re.lastIndex = 0;
    while ((m = re.exec(txt))) {
      const u = m[2].replace(/\\\\\\//g, '/');
      if (!(u in tmap)) tmap[u] = Number(m[1]);
    }
  }
  const out = [];
  for (const el of document.querySelectorAll('div[role="article"]')) {
    const as = [...el.querySelectorAll('a[href*="story_fbid="], a[href*="/posts/"], a[href*="/reel/"]')]
      .map(a => a.href.split('&__')[0]).filter(Boolean);
    const mine = as.filter(h => h.indexOf(PAGE_ID) >= 0);
    const reels = as.filter(h => h.indexOf('/reel/') >= 0);
    const ownPage = (el.innerHTML || '').indexOf(PAGE_ID) >= 0;
    const vids = [...el.querySelectorAll('video')].map(v => ({
      src: v.currentSrc || v.src || '',
      poster: v.poster || '',
      dur: Number(v.duration) || 0,
      w: Number(v.videoWidth) || 0,
      h: Number(v.videoHeight) || 0
    }));
    const texts = [...el.querySelectorAll('div[dir="auto"]')]
      .map(d => (d.innerText || '').trim()).filter(t => t.length > 20);
    const imgs = [...el.querySelectorAll('img[src*="scontent"], img[src*="fbcdn"]')]
      .map(i => ({ src: i.currentSrc || i.src, w: i.naturalWidth || 0, h: i.naturalHeight || 0 }))
      .filter(i => i.src && i.w >= 200)
      .sort((a, b) => b.w * b.h - a.w * a.h);
    out.push({
      url: ((vids.length > 0 || reels.length > 0) && reels[0]) ? reels[0] : (mine[0] || reels[0] || ''),
      own: mine.length > 0 || (reels.length > 0 && ownPage),
      isReel: reels.length > 0,
      text: texts[0] || '',
      img: imgs[0] || null,
      vid: vids[0] || null
    });
  }
  return { posts: out, times: tmap };
})()`;

async function openBrowser() {
  const profile = fs.mkdtempSync('/tmp/pr-chrome-');
  const chrome = spawn(CHROME, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--mute-audio', '--window-size=1280,1800',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    `--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let cerr = ''; chrome.stderr.on('data', d => { cerr += d.toString().slice(0, 4000); });
  let version = null;
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/json/version`); if (r.ok) { version = await r.json(); break; } } catch {}
    await sleep(250);
  }
  if (!version) { try { chrome.kill('SIGKILL'); } catch {} throw new Error('المتصفح ماقامش: ' + cerr.slice(-400)); }
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('websocket')); });
  const send = (method, params = {}, sessionId) => {
    const mid = ++id;
    ws.send(JSON.stringify({ id: mid, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((res, rej) => { pending.set(mid, { res, rej }); setTimeout(() => { if (pending.has(mid)) { pending.delete(mid); rej(new Error('timeout ' + method)); } }, 60000); });
  };
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Page.enable', {}, sessionId);
  await send('Network.enable', {}, sessionId);
  await send('Network.setUserAgentOverride', { userAgent: UA, acceptLanguage: 'ar-EG,ar;q=0.9,en;q=0.8' }, sessionId);
  const close = () => { try { ws.close(); } catch {} try { chrome.kill('SIGKILL'); } catch {} try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} };
  return { send, sessionId, close };
}

async function grabPage(b, page) {
  await b.send('Page.navigate', { url: page.url }, b.sessionId);
  await sleep(6000);
  for (let i = 0; i < 4; i++) {
    await b.send('Runtime.evaluate', { expression: 'window.scrollTo(0, document.body.scrollHeight)', returnByValue: true }, b.sessionId);
    await sleep(2000);
  }
  const r = await b.send('Runtime.evaluate', { expression: extractExpr(page.id), returnByValue: true }, b.sessionId);
  const data = (r.result && r.result.value) || { posts: [], times: {} };
  const own = data.posts.filter(p => p.own && p.text);
  log(`${page.short}: ${data.posts.length} articles → ${own.length} منشورات للصفحة`);
  const posts = [];
  const seen = new Set();
  for (const p of own) {
    const m = p.url.match(/story_fbid=([^&]+)/) || p.url.match(/\/posts\/([^/?]+)/) || p.url.match(/\/reel\/(\d+)/);
    const key = m ? m[1] : p.url;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    let ts = null;
    for (const [k, v] of Object.entries(data.times || {})) { if (k.indexOf(p.url) === 0 || p.url.indexOf(k.split('?')[0]) === 0) { ts = v; break; } }
    const text = p.text.replace(/\s+/g, ' ').replace(/[\u2026.]*\s*عرض المزيد\s*$/, '').trim();
    const isVideo = !!(p.vid || p.isReel);
    posts.push({
      id: key, url: p.url, text,
      img: p.img ? p.img.src : null,
      video: isVideo ? p.url : null,
      duration: isVideo && p.vid && p.vid.dur > 0 ? Math.round(p.vid.dur) : null,
      kind: isVideo ? 'فيديو' : 'صورة',
      ts, pageId: page.id, source: page.short, sourceName: page.name
    });
  }
  // البوستات اللي تاريخها مش معروف (زي الريلز) بنعتبرها الأحدث، لأن فيد الصفحة بيرجع الأحدث الأول.
  posts.sort((a, b2) => {
    const ta = a.ts || 0, tb = b2.ts || 0;
    if (!ta && !tb) return 0;
    if (!ta) return -1;
    if (!tb) return 1;
    return tb - ta;
  });
  return posts;
}

async function main() {
  let prev = [];
  try { prev = (JSON.parse(fs.readFileSync(OUT, 'utf8')).posts || []); } catch {}

  const fresh = [];
  let b = null;
  try {
    b = await openBrowser();
    for (const page of PAGES) {
      try { fresh.push(...await grabPage(b, page)); }
      catch (e) { log(`${page.short}: فشل — ${e.message}`); }
    }
  } finally { if (b) b.close(); }

  // نكمّل من النسخة المحفوظة لو الصفحة عرضت أقل من المطلوب للزوار.
  const byId = new Map();
  for (const p of fresh) byId.set(p.pageId + '|' + p.id, p);
  for (const old of prev) {
    if (!old || !old.id || !old.url || !old.text) continue;
    const k = (old.pageId || PAGES[0].id) + '|' + old.id;
    if (!byId.has(k)) {
      if (old.image && !fs.existsSync(old.image)) old.image = null;
      byId.set(k, { ...old, prev: true });
    }
  }
  const all = [...byId.values()];
  const ordered = [];
  const seenText = new Set();
  const norm = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 90);
  for (const page of PAGES) {
    const mine = all.filter(p => (p.pageId || PAGES[0].id) === page.id)
      .sort((x, y) => {
        const tx = x.publishedAt ? new Date(x.publishedAt).getTime() : (x.ts ? x.ts * 1000 : Infinity);
        const ty = y.publishedAt ? new Date(y.publishedAt).getTime() : (y.ts ? y.ts * 1000 : Infinity);
        return ty - tx;
      });
    for (const p of mine) {
      const k = norm(p.text || p.title);
      if (k && seenText.has(k)) continue; // نفس الخبر منشور على الصفحتين — نعرضه مرة واحدة
      if (k) seenText.add(k);
      ordered.push(p);
    }
  }
  const top = ordered.slice(0, MAX_POSTS);
  log('المجموع المتاح:', ordered.length, '→ هننشر', top.length);

  fs.mkdirSync(IMG_DIR, { recursive: true });
  const out = [];
  for (const p of top) {
    let image = p.image || null;
    if (p.img && !image) {
      try {
        const res = await fetch(p.img, { headers: { 'user-agent': UA, referer: 'https://www.facebook.com/' } });
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        const ext = ct.includes('png') ? 'png' : ct.includes('webp') ? 'webp' : 'jpg';
        const name = path.join(IMG_DIR, `${p.pageId}-${String(p.id).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 50)}.${ext}`);
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 2000 && buf.length < 4_000_000) { fs.writeFileSync(name, buf); image = path.relative('.', name); log('صورة ok', image, buf.length); }
          else log('صورة مرفوضة (حجم)', buf.length);
        } else log('صورة http', res.status);
      } catch (e) { log('صورة فشلت', e.message); }
    }
    const title = (p.text.split(/\n|\.\.|،/)[0] || p.text).trim().slice(0, 110);
    out.push({
      id: p.id, source: p.source || PAGES[0].short, sourceName: p.sourceName || PAGES[0].name, pageId: p.pageId || PAGES[0].id,
      title, text: (p.text || '').slice(0, 600), url: p.url, image,
      video: p.video || null, duration: p.duration || null, kind: p.kind || 'صورة',
      publishedAt: p.publishedAt || (p.ts ? new Date(p.ts * 1000).toISOString() : null)
    });
  }

  const doc = {
    generatedAt: new Date().toISOString(),
    method: 'anonymous-headless-browser',
    pages: PAGES.map(p => ({ id: p.id, name: p.name, url: p.url })),
    count: out.length,
    posts: out,
    note: out.length
      ? 'آخر منشورات صفحات العلاقات العامة على فيسبوك كما ظهرت للزوار (بدون تسجيل دخول).'
      : 'الصفحات مارجعتش منشورات للزوار دلوقتي.'
  };
  fs.writeFileSync(OUT, JSON.stringify(doc, null, 2) + '\n', 'utf8');
  log('كتب', OUT, 'count=' + out.length);
  if (!out.length) log('WARN: صفر منشورات — الموقع هيرجع يعرض إعلانات الأقسام في الشريط.');
}
main().catch(e => { console.error('[pr-news] FAILED:', e.message); process.exit(1); });
