// بحث يوتيوب من غير مفتاح: بيقرأ صفحة نتائج البحث ويطلع أفضل فيديوهات لكل مادة/صف/ترم،
// وبيحفظها في proposals.json (مقترحات) لحد ما حد يراجعها قبل ما تدخل الشيت الأساسي.
import { readFile, writeFile } from 'node:fs/promises';

const ENDPOINT = 'https://script.google.com/macros/s/AKfycbwRR8-XRQgHnAsUb1vlLPW_Pj9qr7GoD_M-2WFpXbbZyITaouZ_ARN4O_XB3A28Q49LzA/exec';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const CURSOR_FILE = 'search-cursor.json';
const OUT_FILE = 'proposals.json';
const MAX_QUERIES = Number(process.env.YT_MAX || 12);   // عدد البحوث في المرة الواحدة
const PER_COMBO = Number(process.env.YT_PER || 20);     // أقل عدد مقترحات لكل مادة (كان 4)

function dec(s){ return String(s||'').replace(/\\u0026/g,'&').replace(/\\"/g,'"').replace(/\s+/g,' ').trim(); }

function parseResults(html){
  const out = [];
  const parts = html.split('"videoRenderer":{');
  for (let i=1;i<parts.length;i++){
    const chunk = parts[i].slice(0, 6000);
    const id = (chunk.match(/"videoId":"([\w-]{11})"/)||[])[1];
    if(!id) continue;
    const title = dec((chunk.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.){5,200})"/)||[])[1]);
    const ch = dec((chunk.match(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.){2,80})"/)||chunk.match(/"longBylineText":\{"runs":\[\{"text":"((?:[^"\\]|\\.){2,80})"/)||[])[1]);
    const pub = dec((chunk.match(/"publishedTimeText":\{"simpleText":"([^"]{2,40})"/)||[])[1]);
    const len = dec((chunk.match(/"lengthText":\{[^}]*"simpleText":"([^"]{2,20})"/)||[])[1]);
    if(!title) continue;
    out.push({ videoId: id, title, channel: ch, published: pub, length: len });
  }
  const seen = new Set();
  return out.filter(v => (seen.has(v.videoId) ? false : (seen.add(v.videoId), true)));
}

async function search(q){
  const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&hl=ar&gl=EG';
  const ctrl = new AbortController();
  const t = setTimeout(()=>ctrl.abort(), 25000);
  try{
    const r = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ar,en;q=0.8' }, signal: ctrl.signal });
    if(!r.ok) return { ok:false, code:r.status, videos:[] };
    return { ok:true, code:200, videos: parseResults(await r.text()) };
  }catch(e){ return { ok:false, code:0, videos:[], error:String(e.message||e) }; }
  finally{ clearTimeout(t); }
}

function isShort(v){
  const m = (v.length||'').match(/^(\d+):(\d{2})$/);
  if(m) return (+m[1]*60 + +m[2]) < 240;
  return false;
}

const rows = await (await fetch(ENDPOINT + '?action=links&_=' + Date.now(), { headers:{'user-agent':UA} })).json();
const existing = new Set((rows||[]).map(r=>String(r.url||'')));
const combos = [];
const seenCombo = new Set();
for (const r of (rows||[])) {
  const g = String(r.grade||''), s = String(r.subject||''), t = String(r.term||'');
  if(!g || !s || !t || s==='كل المواد') continue;
  const k = g+'|'+s+'|'+t;
  if(seenCombo.has(k)) continue;
  seenCombo.add(k); combos.push({ grade:g, subject:s, term:t });
}
// لو الشيت فاضي، بنكوّن قائمة أساسية
if(!combos.length){
  for(const g of ['الثالث الإعدادي','الثالث الثانوي','السادس الابتدائي'])
    for(const s of ['اللغة العربية','الرياضيات','العلوم','اللغة الإنجليزية'])
      for(const t of ['الأول','الثاني']) combos.push({ grade:g, subject:s, term:t });
}

let cursor = 0;
try { cursor = JSON.parse(await readFile(CURSOR_FILE,'utf8')).next || 0; } catch {}
const slice = [];
for(let i=0;i<Math.min(MAX_QUERIES, combos.length);i++) slice.push(combos[(cursor+i) % combos.length]);
const next = (cursor + slice.length) % combos.length;

const proposals = [];
const picked = new Set();

// كل مادة بتتسأل بأكتر من صيغة عشان نوصل للعدد المطلوب من فيديوهات مختلفة
function variants(c){
  return [
    `شرح ${c.subject} ${c.grade} الترم ${c.term} المنهج الجديد`,
    `مراجعة ${c.subject} ${c.grade} الترم ${c.term}`,
    `درس ${c.subject} ${c.grade} الترم ${c.term}`,
    `حل تمارين ${c.subject} ${c.grade} الترم ${c.term}`,
    `${c.subject} ${c.grade} الترم ${c.term} شرح كامل`
  ];
}

// استبعاد الفيديوهات الطويلة جدًا (٤ ساعات أو أكتر) لأنها بثوث مش دروس
function isTooLong(v){
  const m = (v.length||'').match(/^(\d+):(\d{2}):(\d{2})$/);
  return m ? (+m[1]) >= 4 : false;
}

for(const c of slice){
  const got = [];
  for(const q of variants(c)){
    if(got.length >= PER_COMBO) break;
    const r = await search(q);
    if(!r.ok){ console.log('FAIL ' + q + ' code=' + r.code); continue; }
    const good = r.videos
      .filter(v => !isShort(v))
      .filter(v => !isTooLong(v))
      .filter(v => { const u = 'https://www.youtube.com/watch?v=' + v.videoId; return !existing.has(u) && !picked.has(v.videoId); })
      .filter(v => /شرح|مراجعة|درس|منهج|حل|تمارين/.test(v.title));
    for(const v of good){
      if(got.length >= PER_COMBO) break;
      picked.add(v.videoId);
      got.push(v);
    }
    await new Promise(res=>setTimeout(res, 1200));
  }
  console.log(`${c.grade} | ${c.subject} | ${c.term}: ${got.length}`);
  for(const v of got){
    proposals.push({
      grade:c.grade, subject:c.subject, term:c.term,
      title:v.title, channel:v.channel, url:'https://www.youtube.com/watch?v='+v.videoId,
      published:v.published, length:v.length,
      query:`شرح ${c.subject} ${c.grade} الترم ${c.term}`,
      foundAt:new Date().toISOString()
    });
  }
}

await writeFile(OUT_FILE, JSON.stringify({ generatedAt:new Date().toISOString(), count:proposals.length, proposals }, null, 1) + '\n', 'utf8');
await writeFile(CURSOR_FILE, JSON.stringify({ next, total: combos.length, updatedAt:new Date().toISOString() }, null, 1) + '\n', 'utf8');
console.log(`اقتراحات: ${proposals.length} من ${slice.length} بحث، المؤشر الجاي ${next}/${combos.length}`);

