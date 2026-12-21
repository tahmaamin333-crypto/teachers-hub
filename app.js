(async function(){
const S = window.SITE, app = document.getElementById("app");
const schools = await (await fetch("schools.json?v="+Math.floor(Date.now()/600000),{cache:"default"})).json();
const F = k => S.forms[k];
const btn = (k, label, cls="") => F(k)
  ? `<a class="btn ${cls}" href="${F(k)}" target="_blank" rel="noopener">${label}</a>`
  : `<span class="btn off">${label} (قيد الإعداد)</span>`;
const DEPTS = {finance:"التوجيه المالي", follow:"المتابعة", plan:"التخطيط", hr:"شؤون العاملين", pr:"العلاقات العامة", pay:"الحسابات والصرف"};
const ROLE_OPTS = ["موظف بالإدارة","معلم","مرشد مالي","مشرف متابعة","موظف تخطيط","موظف شؤون عاملين","مسؤول علاقات عامة","مدير مدرسة","ولي أمر","طالب","أخرى"];
const roles = {
  student:{ic:"🎓",n:"طالب",d:"ملفات ومذكرات مدرستك",school:true},
  parent:{ic:"👪",n:"ولي أمر",d:"مدرسة ابنك + إرسال رسالة أو شكوى",school:true},
  school:{ic:"🏫",n:"معلومات المدارس",d:"تصفح بيانات المدارس والخدمات التعليمية العامة",school:true},
  finance:{ic:"💼",n:"التوجيه المالي",d:"زيارات التوجيه المالي والحسابات",dept:true},
  follow:{ic:"📋",n:"المتابعة",d:"تسجيل زيارات المتابعة للمدارس",dept:true},
  plan:{ic:"🗂️",n:"التخطيط",d:"أنشطة وأسئلة قسم التخطيط",dept:true},
  hr:{ic:"🧾",n:"شؤون العاملين",d:"طلبات بيانات من المدارس",dept:true}
};
const depts = ["مدير الإدارة","التوجيه المالي","المتابعة","التخطيط","الحسابات والمدفوعات","أخرى"];

/* ───────── الجلسة والأدوار (طالب / ولي أمر / موظف) ───────── */
const SKEY = "session";
function sess(){ try{ return JSON.parse(localStorage.getItem(SKEY)||"null"); }catch(e){ return null; } }
function saveSess(v){
  localStorage.setItem(SKEY, JSON.stringify(v));
  /* توافق مع بقية الصفحات اللي بتقرأ visitor (رفع الملفات، لوحة المدير) */
  localStorage.setItem("visitor", JSON.stringify({name:v.name||"",phone:v.phone||"",email:v.email||""}));
  saveProfile(v);
}
function clearSess(){ localStorage.removeItem(SKEY); localStorage.removeItem("visitor"); dropProfile(); }
/* ── الهوية على الجهاز: التسجيل مرة واحدة بس ──
   الجلسة بتتحفظ في localStorage وكمان في كوكي طويل العمر، فلو المتصفح مسح التخزين
   أو قفل التطبيق، الموقع يفتكر المستخدم ويدخله على طول من غير ما يسأله يسجل تاني. */
const PKEY = "session_profile", CK = "th_uid";
function ckSet(v){ try{ document.cookie = CK+"="+encodeURIComponent(v)+";path=/;max-age="+(730*86400)+";SameSite=Lax"+(location.protocol==="https:"?";Secure":""); }catch(e){} }
function ckGet(){ try{ const m=document.cookie.match(/(?:^|;\s*)th_uid=([^;]*)/); return m?decodeURIComponent(m[1]):""; }catch(e){ return ""; } }
function ckDel(){ try{ document.cookie = CK+"=;path=/;max-age=0"; }catch(e){} }
function saveProfile(v){ const t=JSON.stringify(v); try{ localStorage.setItem(PKEY,t); }catch(e){} ckSet(t); }
function loadProfile(){
  try{ const s=localStorage.getItem(PKEY); if(s) return JSON.parse(s); }catch(e){}
  const c=ckGet(); if(c){ try{ const p=JSON.parse(c); try{ localStorage.setItem(PKEY,c); }catch(e){} return p; }catch(e){} }
  return null;
}
function dropProfile(){ try{ localStorage.removeItem(PKEY); }catch(e){} ckDel(); }
function isStaff(){ const s=sess(); return !!(s && s.role==="staff" && s.staff && s.staff.verified===true && s.staff.token); }
function isDirector(){ const s=sess(); return isStaff() && s.staff.level==="director"; }
function canAccess(a){ if(!a||a==="public") return true; if(a==="staff") return isStaff(); if(a==="director") return isDirector(); return false; }
function mySchoolIds(){ const s=sess(); return (s&&Array.isArray(s.schools))?s.schools.map(String):[]; }
const ROLE_AR = {student:"طالب", parent:"ولي أمر", staff:"من العاملين"};
let cbn = 0;
function jsonp(url, tag){
  return new Promise(res=>{
    const cb = "jcb"+tag+(++cbn);
    window[cb] = d=>{ res(d); try{delete window[cb];}catch(e){window[cb]=undefined;} };
    const s = document.createElement("script");
    s.src = url + (url.includes("?")?"&":"?") + "callback=" + cb;
    s.onerror = ()=>res(null);
    document.body.appendChild(s);
    setTimeout(()=>{ if(window[cb]){ window[cb](null); } }, 15000);
  });
}
function esc(s){ return String(s||"").replace(/[&<>"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])); }
async function loadFeed(dept){
  const el = document.getElementById("feed"); if(!el) return;
  el.innerHTML = "<p class='muted'>جاري تحميل الإعلانات...</p>";
  const d = await jsonp(S.visitorsEndpoint+"?dept="+encodeURIComponent(dept), "f");
  if(!d || !d.length){ el.innerHTML = "<p class='muted'>لا توجد إعلانات بعد.</p>"; return; }
  el.innerHTML = d.map(p=>`<div class="post">
    ${p.img?`<img class="pimg" src="${esc(p.img)}" alt="" loading="lazy">`:""}
    <div class="phead"><b>${esc(p.name)}</b><small>${new Date(p.time).toLocaleString("ar-EG")}</small></div>
    <p>${esc(p.text)}</p>
    ${p.link?`<a href="${esc(p.link)}" target="_blank" rel="noopener">فتح الرابط ←</a>`:""}
  </div>`).join("");
}
async function sendPost(dept){
  if(!isStaff()) return;
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const t = document.getElementById("ptext").value.trim();
  const link = document.getElementById("plink").value.trim();
  const st = document.getElementById("pstat");
  if(!t){ st.textContent = "اكتب نص الإعلان أولا."; return; }
  st.textContent = "جاري النشر...";
  const q = new URLSearchParams({action:"post", name:v.name||"", phone:v.phone||"", email:v.email||"", dept:dept, text:t.slice(0,700), link:link});
  const r = await jsonp(S.visitorsEndpoint+"?"+q.toString(), "p");
  if(r==="ok"){ st.textContent = "✅ تم النشر"; document.getElementById("ptext").value=""; document.getElementById("plink").value=""; loadFeed(dept); }
  else if(r==="denied"){ st.textContent = "⛔ غير مصرح لك بالنشر في هذا القسم. اطلب الصلاحية من الإدارة (تُمنح من مدير الإدارة فقط)."; }
  else st.textContent = "تعذر النشر الآن. حاول بعد قليل.";
}
async function sendPhoto(){
  if(!isStaff()) return;
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const inp = document.getElementById("pimg"), st = document.getElementById("phstat");
  const f = inp.files && inp.files[0];
  if(!f){ st.textContent = "اختر صورة أولا."; return; }
  st.textContent = "جاري تجهيز الصورة...";
  const b64 = await new Promise((res,rej)=>{
    const img = new Image();
    img.onload = ()=>{
      const m = Math.min(1, 1200/Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width*m); c.height = Math.round(img.height*m);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", .8).split(",")[1]);
    };
    img.onerror = rej;
    img.src = URL.createObjectURL(f);
  });
  st.textContent = "جاري الرفع...";
  try{
    await fetch(S.visitorsEndpoint, {method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain"},
      body: JSON.stringify({action:"photo", name:v.name||"", phone:v.phone||"", email:v.email||"", caption:document.getElementById("pcap").value.trim(), image:b64, mime:"image/jpeg"})});
    st.textContent = "تم الإرسال. ستظهر الصورة هنا خلال دقيقة إذا كنت مصرحا لك بالنشر.";
    inp.value=""; document.getElementById("pcap").value="";
    setTimeout(()=>loadFeed("العلاقات العامة"), 9000);
  }catch(e){ st.textContent = "تعذر الرفع. حاول بعد قليل."; }
}
let tfSel = null;
function tfPick(f){
  tfSel = f || null;
  document.getElementById("tfname").textContent = f ? ("الملف المختار: " + f.name + " (" + Math.ceil(f.size/1024) + " كيلوبايت)") : "";
}
async function sendTeacherFile(schoolName){
  if(!isStaff()) return;
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const st = document.getElementById("ustat");
  const f = tfSel;
  if(!f){ st.textContent = "اختر صورة أو ملفا أولا بأحد الزرين بالأعلى."; return; }
  if(f.size > 15*1024*1024){ st.textContent = "⛔ الملف أكبر من 15 ميجا. صغّر الملف وحاول مرة أخرى."; return; }
  let b64, mime = (f.type||"").toLowerCase();
  const em = f.name.match(/\.([A-Za-z0-9]{1,5})$/);
  const ext = em ? em[1].toLowerCase() : "";
  const isImg = mime.startsWith("image/") || ["jpg","jpeg","png","webp"].includes(ext);
  try{
    if(isImg){
      mime = "image/jpeg";
      st.textContent = "جاري ضغط الصورة...";
      b64 = await new Promise((res,rej)=>{
        const img = new Image();
        img.onload = ()=>{
          const m = Math.min(1, 1600/Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width*m); c.height = Math.round(img.height*m);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL("image/jpeg", .8).split(",")[1]);
        };
        img.onerror = rej;
        img.src = URL.createObjectURL(f);
      });
    } else {
      if(f.size > 7*1024*1024){ st.textContent = "⛔ الملف أكبر من 7 ميجا. قلل حجمه وحاول مرة أخرى."; return; }
      if(!mime || mime==="application/octet-stream"){
        mime = ({pdf:"application/pdf", doc:"application/msword", docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"})[ext] || "";
      }
      if(["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"].indexOf(mime) < 0){
        st.textContent = "⛔ النوع غير مسموح. المسموح: صور أو PDF أو Word فقط."; return;
      }
      st.textContent = "جاري تجهيز الملف...";
      b64 = await new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(String(r.result).split(",")[1]); r.onerror=rej; r.readAsDataURL(f); });
    }
  }catch(e){ st.textContent = "⛔ تعذر تجهيز الملف. حاول بملف آخر."; return; }
  st.textContent = "جاري الرفع... انتظر قليلا.";
  try{
    const resp = await fetch(S.visitorsEndpoint, {method:"POST", headers:{"Content-Type":"text/plain"},
      body: JSON.stringify({action:"teacherfile", name:v.name||"", phone:v.phone||"", email:v.email||"", school:schoolName||"", desc:document.getElementById("tfdesc").value.trim(), filename:f.name, mime:mime, file:b64})});
    const t = (await resp.text()).trim();
    if(t==="ok"){ st.textContent = "✅ تم رفع الملف بنجاح وحُفظ في ملفات الإدارة الخاصة."; tfSel=null; document.getElementById("tfile").value=""; document.getElementById("tfile2").value=""; document.getElementById("tfname").textContent=""; document.getElementById("tfdesc").value=""; }
    else if(t==="denied"){ st.textContent = "⛔ غير مسموح: سجل خروجك ثم سجل دخولك من جديد وحاول مرة أخرى."; }
    else if(t==="too-big"){ st.textContent = "⛔ الملف كبير. صغّر حجمه وحاول مرة أخرى."; }
    else if(t==="bad-type"){ st.textContent = "⛔ النوع غير مسموح. المسموح: صور أو PDF أو Word فقط."; }
    else { st.textContent = "⛔ تعذر الرفع (رد غير متوقع من الخادم). حاول مرة أخرى، وإن تكرر الأمر أرسل الملف واتساب على 01111201009."; }
  }catch(e){ st.textContent = "⛔ تعذر الرفع. تأكد من الاتصال بالإنترنت وحاول مرة أخرى، وإن تكرر الأمر أرسل الملف واتساب على 01111201009."; }
}
function wireCoordSearch(){
  wireSchSearch("ccurq","ccurqres",(s)=>{ const e=document.getElementById("ccur"); if(e) e.value=s.name; const r=document.getElementById("ccurqres"); if(r) r.innerHTML=""; });
  wireSchSearch("ccorq","ccorqres",(s)=>{ const e=document.getElementById("ccor"); if(e) e.value=s.name; const r=document.getElementById("ccorqres"); if(r) r.innerHTML=""; });
}
function coordForm(kind){
  return `<div class="box"><b>📝 تحديث بياناتك بنفسك</b>
   <p class="muted">اختر مدرستك المسجلة حاليا والمدرسة الصحيحة التي تعمل بها فعلا، ثم اضغط حفظ. يُحفظ طلبك في سجل خاص بالإدارة، ولا يُعتمد التعديل إلا بعد مراجعة مدير الإدارة.</p>
   <input id="ccurq" type="search" placeholder="🔎 دور على مدرستك المسجلة" autocomplete="off"><div id="ccurqres" class="schres"></div>
   <select id="ccur"><option value="">مدرستك المسجلة حاليا (اتركها فارغة إن لم تكن مسجلا)</option>${schools.map(s=>`<option>${s.name}</option>`).join("")}</select>
   <input id="ccorq" type="search" placeholder="🔎 دور على المدرسة الصحيحة" autocomplete="off"><div id="ccorqres" class="schres"></div>
   <select id="ccor"><option value="">المدرسة الصحيحة التي تعمل بها *</option>${schools.map(s=>`<option>${s.name}</option>`).join("")}</select>
   <input id="cnote" placeholder="ملاحظات (اختياري)" maxlength="500">
   <button class="btn" type="button" id="bsave">حفظ</button><div id="cstat" class="muted"></div></div>
  <div class="box"><b>🗂️ سجلّي أنا فقط</b><p class="muted">تظهر هنا طلباتك أنت فقط، مرتبطة برقم هاتفك أو بريدك المسجل به، ولا يمكن لأحد غيرك رؤيتها (للسرية).</p><button class="btn" type="button" id="bmine">عرض سجلي</button><div id="mine"></div></div>`;
}
async function sendCoord(kind){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const cur = document.getElementById("ccur").value, cor = document.getElementById("ccor").value;
  const note = document.getElementById("cnote").value.trim(), st = document.getElementById("cstat");
  if(!cor){ st.textContent = "اختر المدرسة الصحيحة أولا."; return; }
  st.textContent = "جاري الحفظ...";
  try{
    await fetch(S.visitorsEndpoint, {method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain"},
      body: JSON.stringify({action:"coord", kind:kind, name:v.name||"", phone:v.phone||"", email:v.email||"", current:cur, correct:cor, notes:note})});
    st.textContent = "✅ تم إرسال طلبك وهو الآن بانتظار مراجعة مدير الإدارة.";
    setTimeout(loadMine, 3500);
  }catch(e){ st.textContent = "تعذر الحفظ. حاول بعد قليل."; }
}
async function loadMine(){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const el = document.getElementById("mine"); if(!el) return;
  el.innerHTML = "<p class='muted'>جاري التحميل...</p>";
  const q = new URLSearchParams({action:"mycoord", phone:v.phone||"", email:v.email||""});
  const d = await jsonp(S.visitorsEndpoint+"?"+q.toString(), "m");
  if(!d || !d.length){ el.innerHTML = "<p class='muted'>لا توجد طلبات مسجلة ببياناتك بعد.</p>"; return; }
  el.innerHTML = d.map(r=>`<div class="post"><div class="phead"><b>${esc(r.kind||"تحديث")}</b><small>${new Date(r.time).toLocaleString("ar-EG")}</small></div>
   <p>${r.current?"من: "+esc(r.current)+" → ":""}${esc(r.correct||"")}${r.notes?"<br><small>"+esc(r.notes)+"</small>":""}<br><small>الحالة: <b>${esc(r.status||"بانتظار مراجعة المدير")}</b></small></p></div>`).join("");
}
function wireCoord(kind){
  document.getElementById("bsave").onclick = ()=>sendCoord(kind);
  document.getElementById("bmine").onclick = loadMine;
}
function announceBox(dept, photo){
  return `<div class="box ann"><b>📣 إعلانات وتعليمات القسم</b>
   <div id="feed"><p class="muted">جاري تحميل الإعلانات...</p></div>
   <details class="pform"><summary>✍️ نشر إعلان (للمصرح لهم من القسم فقط)</summary>
     <textarea id="ptext" rows="3" maxlength="700" placeholder="نص الإعلان أو التعليمات"></textarea>
     <input id="plink" type="url" placeholder="رابط مرفق (اختياري)">
     ${photo?`<label class="muted">صورة (للمسؤول المصرح له): <input id="pimg" type="file" accept="image/*"></label><input id="pcap" placeholder="تعليق على الصورة (اختياري)"><button class="btn" type="button" onclick="return false" id="bphoto">رفع الصورة</button><div id="phstat" class="muted"></div>`:""}
     <button class="btn" type="button" id="bpost">نشر</button><div id="pstat" class="muted"></div>
   </details></div>`;
}
function wireAnnounce(dept, photo){
  loadFeed(dept);
  if(!isStaff()){ const f=app.querySelector(".pform"); if(f) f.remove(); return; }
  const b = document.getElementById("bpost"); if(b) b.onclick = ()=>sendPost(dept);
  if(photo){ const bp = document.getElementById("bphoto"); if(bp) bp.onclick = sendPhoto; }
}
/* الأقسام والصلاحيات كلها في ملف إعداد واحد: sections.js */
const SECTIONS = (window.SECTIONS && window.SECTIONS.length) ? window.SECTIONS : [
  {id:"student",n:"طالب",d:"",h:"#/role/student",ic:"🎓",access:"public",kw:""}
];
const SECTION_BY_ID = SECTIONS.reduce((m,s)=>{ m[s.id]=s; return m; },{});
const accessOf = id => (SECTION_BY_ID[id]||{}).access || "public";
const tile = s=>`<a class="tile" href="${s.h}"><div class="ic">${s.ic}</div><b>${s.n}</b><small>${s.d}</small></a>`;
function nrm(s){ return String(s||"").replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ئ/g,"ي").replace(/ؤ/g,"و").replace(/ة/g,"ه").replace(/\s+/g," ").trim(); }
const sq = s => nrm(s).replace(/\s+/g,"");
const SCH_MAX = 12;
function schHits(q, stage){
  const nq = nrm(q), qq = sq(q);
  if(!nq) return [];
  return schools.filter(s => (!stage || s.stage===stage) && (nrm(s.name+" "+s.village).includes(nq) || sq(s.name+" "+s.village).includes(qq)))
    .sort((a,b)=> ((nrm(a.name).startsWith(nq)?0:1)-(nrm(b.name).startsWith(nq)?0:1)) || (a.name.length-b.name.length));
}
function schRowsHtml(hits, more){
  return hits.map(s=>`<button type="button" class="schrow" data-sid="${s.id}"><span><b>${esc(s.name)}</b> <span class="tag">${esc(s.stage)}</span> <small>${esc(s.village)}</small></span><span class="schgo">اختيار ←</span></button>`).join("")
    + (more?`<div class="muted schmore">فيه نتائج أكتر — كمّل حروف من اسم المدرسة.</div>`:"");
}
function wireSchSearch(inputId, resId, onPick){
  const i=document.getElementById(inputId), r=document.getElementById(resId);
  if(!i||!r) return null;
  const draw=()=>{
    const q=i.value.trim();
    if(!q){ r.innerHTML=""; return; }
    const hits=schHits(q);
    r.innerHTML = hits.length ? schRowsHtml(hits.slice(0,SCH_MAX), hits.length>SCH_MAX) : `<div class="muted schmore">مفيش مدرسة بالاسم ده. جرّب أول حروف تانية.</div>`;
    r.querySelectorAll(".schrow").forEach(b=>b.onclick=()=>{ const s=schools.find(x=>x.id==b.getAttribute("data-sid")); if(s) onPick(s, b); });
  };
  i.oninput=draw;
  i.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); const f=r.querySelector(".schrow"); if(f) f.click(); } };
  return draw;
}
function gate(){
  const st = sess(), staff = isStaff(), mine = mySchoolIds();
  const pub = SECTIONS.filter(s=>s.access==="public");
  const stf = SECTIONS.filter(s=>s.access!=="public");
  const homeActions = [
    ["فيديوهات تعليمية خاصة للطلبة", "#/links"],
    ["مذكرات تعليمية للطلاب", "#/notes"],
    ["التوجيه المالي والإداري", "#/role/finance"],
    ["الدورات المتاحة", "#/free"]
  ];
  const homeActionButtons = `<div class="home-action-buttons" role="group" aria-label="اختصارات الخدمات">${homeActions.map(([label,href])=>`<a class="btn home-action" href="${href}">${label}</a>`).join("")}</div>`;
  const myTiles = mine.map(id=>{
    const s = schools.find(x=>String(x.id)===String(id));
    if(!s) return "";
    return `<a class="tile" href="#/school/${s.id}/${staff?"school":st.role}"><div class="ic">🏫</div><b>${esc(s.name)}</b><small>${esc(s.stage||"")}${s.village?" · "+esc(s.village):""}</small></a>`;
  }).join("");
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${esc(S.name)}</h1><p>اختر الخدمة اللي محتاجها</p>
  <input id="gs" class="gsearch" type="search" placeholder="🔎 ابحث عن خدمة أو مدرسة"></div></div>
  <div class="wrap"><div id="gres"></div><div id="ghome">
  ${homeActionButtons}
  ${(st && st.role==="staff" && !staff)?`<div class="note">⏳ طلبك كموظف محفوظ، لكن التحقق من الرقم القومي لسه مش مفعّل على النظام، فمفيش أي صلاحية مفتوحة. <a href="${esc(S.whatsapp||"#")}" target="_blank" rel="noopener">كلّم الإدارة على واتساب</a></div>`:""}
  ${myTiles?`<h2>مدرستي</h2><div class="grid">${myTiles}</div>`:""}
  <h2>الخدمات العامة</h2><div class="grid">${pub.map(tile).join("")}</div>
  <h2>أقسام الإدارة والعاملين</h2>
  ${staff?`<p class="muted">ظاهرة لك بعد التحقق من الرقم القومي.</p><div class="grid">${stf.map(tile).join("")}</div>`
        :`<p class="muted">للعاملين بالإدارة والمدارس فقط، وبتفتح بعد التحقق من الرقم القومي. <a href="#/join/staff">تسجيل كموظف</a></p>`}
  </div>
  <div class="note">الموقع العام يعرض معلومات غير حساسة فقط. لا تُرسل صور بطاقات الرقم القومي أو بيانات طلاب عبر الموقع. <a href="privacy.html">سياسة الخصوصية</a></div></div>`;
  if (!st) {
    const home = document.getElementById("ghome");
    if (home) {
      const optional = document.createElement("div");
      optional.className = "box";
      optional.innerHTML = '<b>التسجيل اختياري</b><p class="muted">سجّل لو حابب تحفظ مدرستك أو بياناتك على هذا الجهاز. تقدر تستخدم الخدمات العامة من غير تسجيل.</p><a class="btn" href="#/register">اختيار الدور والتسجيل</a>';
      home.appendChild(optional);
    }
  }
  const gs=document.getElementById("gs");
  gs.oninput=()=>{
    const q=nrm(gs.value.trim()), r=document.getElementById("gres"), h=document.getElementById("ghome");
    if(!q){ r.innerHTML=""; h.style.display=""; return; }
    h.style.display="none";
    const sv=SECTIONS.filter(s=>canAccess(s.access)).filter(s=>nrm(s.n+" "+s.d+" "+(s.kw||"")).includes(q));
    const qq=sq(gs.value);
    const pool = staff ? schools : schools.filter(s=>mine.indexOf(String(s.id))>=0);
    const sc=pool.filter(s=>{const hh=nrm(s.name+" "+s.village);return hh.includes(q)||sq(hh).includes(qq);}).slice(0,30);
    r.innerHTML=(sv.length?`<h2>خدمات</h2><div class="grid">${sv.map(tile).join("")}</div>`:"")+
      (sc.length?`<h2>مدارس</h2>${sc.map(s=>`<a class="sc" href="#/school/${s.id}/${staff?"info":(st.role||"student")}"><span><b>${esc(s.name)}</b> <span class="tag">${esc(s.stage)}</span> <small>${esc(s.village||"")}</small></span><span>صفحة المدرسة ←</span></a>`).join("")}`:"")+
      ((sv.length||sc.length)?"":"<p>لا توجد نتائج. جرب كلمة أخرى.</p>");
  };
}
function picker(role){
  const r = roles[role];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p><h2>اختر مدرستك</h2>
  <div class="bar"><input id="q" placeholder="ابحث باسم المدرسة أو القرية"><select id="st"><option value="">كل المراحل</option>${[...new Set(schools.map(s=>s.stage))].map(x=>`<option>${esc(x)}</option>`).join("")}</select></div>
  <div class="box"><b>أو اختر من القائمة:</b> <select id="dd"><option value="">-- اختر المدرسة --</option>${schools.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select></div><div id="list"></div></div>`;
  const openSchool = id=>{
    if(role==="student"||role==="parent") location.hash="#/pick/"+id+"/"+role;
    else if(role==="school"&&!isStaff()) location.hash="#/school/"+id+"/info";
    else location.hash="#/school/"+id+"/"+role;
  };
  document.getElementById("dd").onchange=e=>{ if(e.target.value) openSchool(e.target.value); };
  let showAll=false;
  const draw = ()=>{
    const q=document.getElementById("q").value.trim(), stage=document.getElementById("st").value;
    const nq=nrm(q), sqq=sq(q);
    const l=schools.filter(s=>(!stage||s.stage===stage)&&(!q||nrm(s.name+" "+s.village).includes(nq)||sq(s.name+" "+s.village).includes(sqq)));
    const lim = showAll?l.length:15;
    document.getElementById("list").innerHTML = (l.length?l.slice(0,lim).map(s=>`<a class="sc" href="#/school/${esc(s.id)}/${role==="school"&&!isStaff()?"info":role}"><span><b>${esc(s.name)}</b> <span class="tag">${esc(s.stage||"")}</span> <small>${esc(s.village||"")}</small></span><span>دخول ←</span></a>`).join("")+(l.length>lim?`<button class="btn" type="button" id="more">عرض كل النتائج (${l.length})</button>`:""):"<p>لا توجد نتائج. جرّب جزء من اسم المدرسة أو القرية.</p>");
    const mb=document.getElementById("more"); if(mb) mb.onclick=()=>{showAll=true;draw();};
  };
  document.getElementById("q").oninput=draw; document.getElementById("st").onchange=draw; draw();
}
function staff(role){
  const r = roles[role], dept = DEPTS[role];
  const items = {
    follow:[["visit_log","تسجيل زيارة متابعة لمدرسة"],["activity","كتابة نشاط للمتابعة"],["question","سؤال لقسم المتابعة"]],
    finance:[["finance_visit","تسجيل زيارة توجيه مالي"],["activity","كتابة نشاط للتوجيه المالي"],["question","سؤال للتوجيه المالي"]],
    plan:[["activity","كتابة نشاط للتخطيط"],["question","سؤال لقسم التخطيط"]],
    hr:[["data_request","إرسال طلب بيانات لمدارس (اختيار المدارس من قائمة)"],["question","سؤال لشؤون العاملين"],["activity","كتابة نشاط لشؤون العاملين"]]
  }[role];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p><h2>قسم ${r.n}</h2>
  ${dept?announceBox(dept,false):""}
  <div class="box"><b>نماذج القسم</b>${items.map(i=>`<p>${btn(i[0],i[1])}</p>`).join("")}</div>
  <div class="note">النماذج هنا مخصصة للعاملين المصرح لهم، والإجابات تُحفظ في جدول خاص بالقسم.</div></div>`;
  if(dept) wireAnnounce(dept,false);
}
function pr(){
  const fb = (S.facebook||[]).filter(x=>x.url);
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / العلاقات العامة</p><h2>📢 قسم العلاقات العامة</h2>
  <p class="muted">أخبار وفعاليات إدارة العياط التعليمية. تُنشر الصور والأخبار بعد اعتماد مسؤول العلاقات العامة.</p>
  ${announceBox(DEPTS.pr, true)}
  <div class="box"><b>🔗 تابعونا على فيسبوك</b>${fb.length?fb.map(x=>`<p><a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.n||x.url)}</a></p>`).join(""):"<p class='muted'>روابط صفحات الإدارة على فيسبوك تُضاف قريبا.</p>"}</div></div>`;
  wireAnnounce(DEPTS.pr, true);
}
async function admins(){
  let rows = [];
  try{ rows = await (await fetch("coordination.json?v="+Date.now())).json(); }catch(e){}
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / تنسيق الإداريين</p><h2>🏗️ تنسيق الإداريين</h2>
  <div class="note">بيانات مجمعة لكل مدرسة من برنامج تنسيق الإداريين. البيانات الشخصية والتفاصيل لا تُنشر هنا وتبقى في ملفات الإدارة الخاصة.</div>
  ${coordForm("إداري")}
  ${rows.length?`<div class="box"><table class="tbl"><thead><tr><th>المدرسة</th><th>عدد الفصول</th><th>العجز</th><th>الزيادة</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.school)}</td><td>${r.classes??""}</td><td>${r.shortage??""}</td><td>${r.surplus??""}</td></tr>`).join("")}</tbody></table></div>
  <div class="box"><b>قائمة المدارس</b><p class="muted">${rows.map(r=>esc(r.school)).join(" · ")}</p></div>`
  :`<div class="box"><b>البيانات</b><p class="muted">ستُعرض هنا أعداد الفصول والعجز والزيادة لكل مدرسة فور اعتماد البيانات من برنامج تنسيق الإداريين.</p></div>`}
  </div>`;
  wireCoord("إداري"); wireCoordSearch(); staffMoveBox();
}
function teachers(){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / تنسيق المعلمين</p><h2>👨‍🏫 تنسيق المعلمين</h2>
  <div class="note">هنا تطلب تصحيح مدرستك المسجلة. كل طلب يُحفظ ويراجعه مدير الإدارة قبل اعتماده. الجداول العامة للمعلمين تُنشر بعد اعتماد البيانات.</div>
  ${coordForm("معلم")}</div>`;
  wireCoord("معلم"); wireCoordSearch();
}
function telCell(p){
  const d=String(p||"").replace(/\D/g,"");
  if(!(d.length===11 && ["010","011","012","015"].indexOf(d.slice(0,3))>=0)) return "";
  return `<a href="tel:${d}" dir="ltr">${d}</a> · <a href="https://wa.me/2${d}" target="_blank" rel="noopener">واتساب</a>`;
}
function mapUrl(s){
  if(!s.lon||!s.lat) return "";
  return `https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lon}#map=17/${s.lat}/${s.lon}`;
}
function schoolInfo(s){
  const coords = (s.lon&&s.lat) ? `<p class="muted">📍 <a href="${mapUrl(s)}" target="_blank" rel="noopener">افتح موقع المدرسة على الخريطة</a></p>` : "";
  const rows=[
    ["القرية / المنطقة", s.village?esc(s.village):""],
    ["المرحلة", s.stage?esc(s.stage):""],
    ["النوعية", s.type?esc(s.type):""],
    ["كود المدرسة", s.code?`<span dir="ltr">${esc(s.code)}</span>`:""],
    ["العنوان", s.address?esc(s.address):""]
  ].filter(r=>r[1]);
  setTimeout(function(){ loadSchoolContacts(s); }, 0);
  return `<div class="box"><b>🏫 بيانات المدرسة</b><table class="tbl"><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join("")}</tbody></table>
  <div id="scontact"><p class="muted">📞 أرقام الاتصال مش منشورة في الملف العام للموقع. بتظهر للموظف المتحقق من السيرفر الآمن.</p></div>${coords}</div>`;
}
function publicSchool(s, role){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / <a href="#/role/${role==="student"?"student":"parent"}">اختيار المدرسة</a> / ${esc(s.name)}</p>
  <h2>${esc(s.name)}${s.type?` <span class="tag">${esc(s.type)}</span>`:""}</h2>${schoolInfo(s)}
  ${(s.lon&&s.lat)?`<div class="box"><b>🗺️ موقع المدرسة على الخريطة</b><iframe title="خريطة موقع المدرسة" loading="lazy" src="https://www.openstreetmap.org/export/embed.html?bbox=${s.lon-0.004}%2C${s.lat-0.003}%2C${s.lon+0.004}%2C${s.lat+0.003}&amp;layer=mapnik&amp;marker=${s.lat}%2C${s.lon}" style="width:100%;height:320px;border:0;border-radius:12px;margin-top:8px"></iframe></div>`:""}
  <div class="grid">
   ${role==="parent"?`<a class="tile" href="#/complaint/${s.id}"><div class="ic">✉️</div><b>رسالة أو شكوى</b><small>تحصل على رقم متابعة</small></a>`:""}
   <a class="tile" href="#/track"><div class="ic">🔎</div><b>متابعة شكوى</b><small>برقم المتابعة</small></a>
   <a class="tile" href="#/calendar"><div class="ic">📅</div><b>التقويم</b><small>امتحانات وإجازات</small></a>
   <a class="tile" href="#/faq"><div class="ic">❓</div><b>أسئلة شائعة</b><small>الأوراق والإجراءات</small></a>
   <a class="tile" href="#/links/${s.id}"><div class="ic">🎬</div><b>روابط تعلم مجانية</b><small>لكل صف ومادة</small></a>
   <a class="tile" href="#/gov"><div class="ic">🔗</div><b>خدمات الوزارة</b><small>روابط رسمية</small></a>
  </div><div class="note">نتائج الطلاب وغيابهم تُعرض فقط في مواقع الوزارة الرسمية، ولا يعرضها هذا الموقع.</div></div>`;
}
function school(id, role){
  const s = schools.find(x=>x.id==id); if(!s) return gate();
  const ses = sess();
  if (role === "school" && !isStaff()) return blockedPage("school");
  if(role!=="school"){
    if(ses && (ses.role==="student"||ses.role==="parent") && mySchoolIds().indexOf(String(id))<0) return blockedSchool(s);
    if(ses && ses.role==="staff" && !isStaff()) return blockedPage("directory");
    if(role==="info"||role==="student"||role==="parent") return publicSchool(s, role==="info"?"student":role);
    return publicSchool(s,"student");
  }
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / <a href="#/role/${role}">اختيار المدرسة</a> / ${s.name}</p>
  <h2>${s.name}${s.type?` <span class="tag">${esc(s.type)}</span>`:""}</h2><span class="tag">أدوات المدرسة والمعلمين</span> ${schoolInfo(s)}
  <div class="grid" style="margin-top:16px">
   <div class="box"><b>📋 زيارات المتابعة</b><p>سجل زيارات المتابعة لهذه المدرسة.</p>${btn("visit_log","تسجيل زيارة")}</div>
   <div class="box"><b>💼 التوجيه المالي</b><p>زيارات وملاحظات التوجيه المالي.</p>${btn("finance_visit","تسجيل زيارة")}</div>
   <div class="box"><b>🎓 متابعة الطلاب</b><p>متابعة طلاب المدرسة.</p>${btn("student_follow","فتح النموذج")}</div>
   <div class="box"><b>📚 رفع ملفات للطلاب</b><p>للمعلمين: ارفع مذكرة أو ملف تعليمي لطلابك من هنا مباشرة. يُحفظ في ملفات الإدارة الخاصة ولا يظهر على الموقع.</p>
   <input id="tfdesc" placeholder="وصف الملف (المادة / الصف) - اختياري" maxlength="200">
   <input id="tfile" type="file" accept="image/*" style="display:none">
   <input id="tfile2" type="file" accept="application/pdf,.pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:none">
   <p><button class="btn" type="button" id="bcam">📷 صورة من الكاميرا أو المعرض</button></p>
   <p><button class="btn" type="button" id="bfiles">📄 اختيار من الملفات (PDF أو Word)</button></p>
   <div id="tfname" class="muted"></div>
   <button class="btn" type="button" id="bup">رفع الملف</button><div id="ustat" class="muted"></div>
   <div class="note">⚠️ لا ترفع صور بطاقات الرقم القومي أو أي بيانات شخصية لطلاب. المسموح: صور المذكرات وملفات PDF وWord فقط.</div><p class="muted"><small>صورة مذكرة (تُضغط تلقائيا لتصغير الحجم) أو ملف PDF / Word حتى 7 ميجا. يُسجل الرفع باسمك ورقم هاتفك المسجل.</small></p></div>
   <div class="box"><b>🧾 ردّ على طلب بيانات</b><p>للمدرسة: الرد على طلب شؤون العاملين.</p>${btn("school_reply","إرسال البيانات")}</div>
  </div>
  <div class="note">يُحفظ الملف باسم مدرستك تلقائيا: <b>${s.name}</b></div></div>`;
  tfSel = null;
  document.getElementById("bcam").onclick = ()=>document.getElementById("tfile").click();
  document.getElementById("bfiles").onclick = ()=>document.getElementById("tfile2").click();
  document.getElementById("tfile").onchange = e=>tfPick(e.target.files[0]);
  document.getElementById("tfile2").onchange = e=>tfPick(e.target.files[0]);
  document.getElementById("bup").onclick = ()=>sendTeacherFile(s.name);
}

const STAGES = ["رياض أطفال","ابتدائي","إعدادي","ثانوي"];
const GRADES = {
  "رياض أطفال":["KG1","KG2"],
  "ابتدائي":["الأول الابتدائي","الثاني الابتدائي","الثالث الابتدائي","الرابع الابتدائي","الخامس الابتدائي","السادس الابتدائي"],
  "إعدادي":["الأول الإعدادي","الثاني الإعدادي","الثالث الإعدادي"],
  "ثانوي":["الأول الثانوي","الثاني الثانوي","الثالث الثانوي"]
};
const stageOf = st => st==="ثانوي فني" ? "ثانوي" : (GRADES[st] ? st : "");
const TYPE_IC = {"يوتيوب":"▶️","فيسبوك":"📘","منصة":"🌐","أخرى":"🔗"};
let LKMETA = null, LKREQ = 0;

function ytInfo(url){
  const u = String(url||"");
  let m = u.match(/(?:youtube\.com\/watch\?(?:[^#]*&)?v=|youtu\.be\/|youtube\.com\/shorts\/|youtube\.com\/embed\/|youtube\.com\/live\/)([\w-]{11})/);
  if(m) return {kind:"video", id:m[1], embed:"https://www.youtube-nocookie.com/embed/"+m[1]+"?rel=0&modestbranding=1"};
  m = u.match(/[?&]list=([\w-]+)/);
  if(m && /youtube\.com/.test(u)) return {kind:"playlist", id:m[1], embed:"https://www.youtube-nocookie.com/embed/videoseries?list="+m[1]+"&rel=0&modestbranding=1"};
  return {kind:"other", id:null, embed:null};
}
let LKST = null;
async function loadStatus(){
  if(LKST) return LKST;
  try{ const r = await fetch("links-status.json?t="+Math.floor(Date.now()/300000)); const d = await r.json(); LKST = {}; (d.links||[]).forEach(x=>{ LKST[x.url]=x; }); }
  catch(e){ LKST = {}; }
  return LKST;
}
function vcard(r, st){
  const info = ytInfo(r.url);
  const kind = (st && st.kind) || info.kind;
  const title = (st && st.title) || r.name || "فيديو";
  const thumb = (st && st.thumb) || (info.kind==="video" ? "https://i.ytimg.com/vi/"+info.id+"/hqdefault.jpg" : "");
  const note = r.note || "";
  if(kind === "other"){
    return `<a class="lkcard" href="${esc(r.url)}" target="_blank" rel="noopener nofollow"><span class="lkic">🔗</span><span class="lkbody"><b>${esc(title)}</b>${note?`<small>${esc(note)}</small>`:""}</span><span class="lkgo">افتح ←</span></a>`;
  }
  const embed = info.embed || ((st&&st.kind==="playlist") ? "https://www.youtube-nocookie.com/embed/videoseries?list="+((r.url.match(/[?&]list=([\w-]+)/)||[])[1]||"")+"&rel=0" : "");
  const ic = thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy"><span class="vplay">▶</span>`
    : (kind==="playlist"
      ? `<span class="vico"><svg viewBox="0 0 24 24" width="34" height="34" fill="#fff" aria-hidden="true"><path d="M3 6h11v2H3zm0 5h11v2H3zm0 5h7v2H3z"/><path d="M16 8.5l6 3.75-6 3.75z"/></svg></span>`
      : `<span class="vplay">▶</span>`);
  return `<div class="vcard" data-embed="${esc(embed)}">
    <button class="vthumb${thumb?"":" noimg"}" type="button" aria-label="${kind==="playlist"?"تشغيل قائمة التشغيل":"تشغيل الفيديو"}">${ic}</button>
    <div class="vmeta"><b>${esc(title)}</b>${note?`<small>${esc(note)}</small>`:""}<a class="vlink" href="${esc(r.url)}" target="_blank" rel="noopener nofollow">فتح على يوتيوب ←</a></div>
  </div>`;
}

/* ---------- الدورات المجانية ---------- */
let FREE = null;
async function freeList(){
  if(FREE) return FREE;
  try{
    const r = await fetch("free-courses.json?v="+Math.floor(Date.now()/600000),{cache:"default"});
    const d = await r.json();
    FREE = (d.items||[]);
  }catch(e){ FREE = []; }
  return FREE;
}
function freeCard(c){
  const st = c.status==="ok";
  return `<div class="box dcard">
   <div class="dhead"><b>${esc(c.title)}</b><span class="tag">${esc(c.category||"")}</span></div>
   <p class="muted">${esc(c.provider||"")}${c.cert?' · <span class="tag ok">شهادة مجانية</span>':""}</p>
   <p>${st?`<a class="btn sm" href="${esc(c.url)}" target="_blank" rel="noopener">اشترك</a>`:`<span class="muted">مش متاح دلوقتي</span>`}</p>
  </div>`;
}
async function freePage(){
  pageShell("🎓 دورات مجانية","دورات مجانية",`<div class="box">
   <p class="muted">دورات عربية مجانية من منصات معروفة، وكل كارت فيه لينك الاشتراك المباشر. اللينكات بتتفحص كل يوم.</p>
   <div class="drow">
    <button class="btn sm fa" data-a="all" type="button">الكل</button>
    <button class="btn sm off fa" data-a="students" type="button">للطلبة</button>
    <button class="btn sm off fa" data-a="teachers" type="button">للمدرسين</button>
   </div>
   <div id="fc" class="muted">جاري التحميل...</div>
  </div>
  <div id="fr" class="grid dgrid"></div>`);
  const items = await freeList();
  let aud = "all";
  const out = document.getElementById("fr"), cnt = document.getElementById("fc");
  const draw = ()=>{
    const list = items.filter(c=> aud==="all" ? true : (c.audience||[]).indexOf(aud)>=0);
    cnt.textContent = list.length+" دورة";
    out.innerHTML = list.map(freeCard).join("") || '<div class="box">مفيش دورات في التبويب ده دلوقتي.</div>';
  };
  document.querySelectorAll(".fa").forEach(b=>{
    b.onclick = ()=>{ aud = b.getAttribute("data-a");
      document.querySelectorAll(".fa").forEach(x=>{x.classList.add("off");});
      b.classList.remove("off"); draw(); };
  });
  draw();
}


let DIR=null;
async function dirList(){
  if(DIR) return DIR;
  DIR = schools;   /* schools.json هو المصدر الوحيد لبيانات المدارس */
  return DIR;
}
function waLink(p){ const d=String(p||"").replace(/\D/g,""); if(d.length!==11) return ""; return "https://wa.me/2"+d; }
function dirCard(s){
  const ph = telCell(s.phone), cr = telCell(s.cphone);
  return `<div class="box dcard">
   <div class="dhead"><b>${esc(s.name)}</b><span class="tag">${esc(s.stage)}</span>${s.type?`<span class="tag">${esc(s.type)}</span>`:""}</div>
   <p class="muted">${s.code?`كود المدرسة: <span dir="ltr">${esc(s.code)}</span>`:"كود المدرسة: —"}</p>
   <p>👤 مدير المدرسة: ${s.principal?esc(s.principal):"—"}</p>
   <p>📞 ${ph||"—"}</p>
   <p>🆘 مسؤول الأزمات: ${s.crisis?esc(s.crisis):"—"}${cr?" · "+cr:""}</p>
   <p>${mapUrl(s)?`📍 <a href="${mapUrl(s)}" target="_blank" rel="noopener">الموقع على الخريطة</a>`:"<span class='muted'>الإحداثيات غير متاحة</span>"}</p>
  </div>`;
}
async function directoryPage(){
  const STAGES=[...new Set(schools.map(s=>s.stage).filter(Boolean))];
  const TYPES=[...new Set(schools.map(s=>s.type).filter(Boolean))];
  pageShell("🏫 دليل المدارس","دليل المدارس",`<div class="note">📞 أرقام المديرين ومسؤول الأزمات اتشالت من الملف العام للموقع، وبتظهر هنا بعد ما يتفعّل السيرفر الآمن للموظفين.</div>
  <div class="box">
   <input id="dq" type="search" placeholder="🔎 ابحث باسم المدرسة أو المدير أو الكود">
   <div class="drow">
    <select id="ds"><option value="">كل المراحل</option>${STAGES.map(x=>`<option>${esc(x)}</option>`).join("")}</select>
    <select id="dt"><option value="">كل الأنواع</option>${TYPES.map(x=>`<option>${esc(x)}</option>`).join("")}</select>
   </div>
   <div id="dc" class="muted"></div>
  </div>
  <div id="dr" class="grid dgrid"></div>`);
  const items = await dirList();
  const q = document.getElementById("dq"), st = document.getElementById("ds"), ty = document.getElementById("dt"), out = document.getElementById("dr"), cnt = document.getElementById("dc");
  if(!out) return;
  const norm = t => String(t||"").replace(/[إأآا]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ").trim();
  const draw = ()=>{
    const k = norm(q.value), sv = st.value, tv = ty.value;
    const hits = items.filter(s=>{
      if(sv && s.stage!==sv) return false;
      if(tv && s.type!==tv) return false;
      if(!k) return true;
      return norm(s.name).indexOf(k)>=0 || norm(s.principal).indexOf(k)>=0 || String(s.code||"").indexOf(k)>=0;
    });
    cnt.textContent = hits.length+" مدرسة"+(k||sv||tv?" (من "+items.length+")":"");
    out.innerHTML = hits.length ? hits.map(dirCard).join("") : `<div class="box"><b>مفيش مدرسة بالبيانات دي</b><p class="muted">جرّب جزء من الاسم أو غيّر الفلتر.</p></div>`;
  };
  q.oninput = draw; st.onchange = draw; ty.onchange = draw;
  draw();
}
function linksPage(sid){
  const s = sid ? schools.find(x=>x.id==sid) : null;
  const st0 = s ? stageOf(s.stage) : "";
  pageShell("🎬 روابط تعلم مجانية","روابط الطلاب",`
  <div class="note">قنوات يوتيوب وصفحات ومنصات تعليمية <b>مجانية</b> لكل صف ومادة. اختار مدرستك وصفك والفصل، وهتلاقي موادك بكل روابطها.</div>
  <div class="box lkbox">
    <label>1) مدرستك <span class="muted">(اختياري، بيحدد المرحلة لوحده)</span></label>
    <input id="lkQ" type="search" placeholder="🔎 اكتب أول حروف من اسم مدرستك" autocomplete="off">
    <div id="lkQres" class="schres"></div>
    <select id="lkSch"><option value="">-- اختر المدرسة --</option>${schools.map(x=>`<option value="${x.id}"${s&&s.id==x.id?" selected":""}>${esc(x.name)} - ${esc(x.stage)}</option>`).join("")}</select>
    <label>2) المرحلة</label>
    <select id="lkStg"><option value="">-- اختر المرحلة --</option>${STAGES.map(x=>`<option${st0===x?" selected":""}>${x}</option>`).join("")}</select>
    <label>3) الصف الدراسي</label>
    <select id="lkGr"><option value="">-- اختر الصف --</option></select>
    <label>4) الفصل الدراسي</label>
    <select id="lkTr"><option value="">-- اختر الفصل --</option><option>الأول</option><option>الثاني</option></select>
    <div id="lkSubWrap" style="display:none"><label>5) المادة</label><select id="lkSub"><option value="">كل المواد</option></select></div>
  </div>
  <div id="lkOut"><p class="muted">جاري تحميل قائمة الروابط...</p></div>`);
  const $=id=>document.getElementById(id);
  const sch=$("lkSch"), stg=$("lkStg"), gr=$("lkGr"), tr=$("lkTr"), sub=$("lkSub"), out=$("lkOut");
  const schBase = sch.innerHTML;
  wireSchSearch("lkQ","lkQres",(s)=>{ sch.value = s.id; sch.onchange(); const r=$("lkQres"); if(r) r.innerHTML=""; });
  const fillGrades = ()=>{
    const list = GRADES[stg.value]||[];
    gr.innerHTML = `<option value="">-- اختر الصف --</option>`+list.map(x=>`<option>${x}</option>`).join("");
    sub.innerHTML = `<option value="">كل المواد</option>`;
    $("lkSubWrap").style.display="none";
  };
  fillGrades();
  sch.onchange = ()=>{ const x=schools.find(y=>y.id==sch.value); if(!x) return; if(stageOf(x.stage)){ stg.value=stageOf(x.stage); fillGrades(); out.innerHTML=""; } else { out.innerHTML = `<p class="muted">مدرسة ${esc(x.stage)}: اختار المرحلة والصف اللي بتدرس فيهم من القوائم.</p>`; } };
  stg.onchange = ()=>{ fillGrades(); out.innerHTML=`<p class="muted">اختار الصف.</p>`; };
  gr.onchange = ()=>loadSubjects();
  tr.onchange = ()=>loadSubjects();
  sub.onchange = ()=>drawLinks();
  async function loadSubjects(){
    if(!gr.value){ out.innerHTML = `<p class="muted">اختار الصف الأول.</p>`; return; }
    if(!tr.value){ out.innerHTML = `<p class="muted">اختار الفصل الدراسي.</p>`; return; }
    if(!LKMETA){ out.innerHTML = `<p class="muted">جاري التحميل...</p>`; LKMETA = (await jsonp(S.visitorsEndpoint+"?action=linkmeta&_="+Date.now(),"m")) || []; }
    const stgv = stg.value;
    const subs = [...new Set(LKMETA.filter(m=>(m.grade===gr.value || (m.grade==="كل الصفوف" && (!stgv || !m.stage || m.stage===stgv))) && (m.term===tr.value||m.term==="العام")).map(m=>m.subject))].filter(x=>x && x!=="كل المواد");
    sub.innerHTML = `<option value="">كل المواد (${subs.length})</option>`+subs.map(x=>`<option>${esc(x)}</option>`).join("");
    $("lkSubWrap").style.display = subs.length? "block":"none";
    drawLinks();
  }
  async function drawLinks(){
    if(!gr.value||!tr.value) return;
    const req = ++LKREQ;
    out.innerHTML = `<p class="muted">جاري تحميل الروابط...</p>`;
    const q = S.visitorsEndpoint+"?action=links&stage="+encodeURIComponent(stg.value)+"&grade="+encodeURIComponent(gr.value)+"&term="+encodeURIComponent(tr.value)+(sub.value?"&subject="+encodeURIComponent(sub.value):"")+"&_="+Date.now();
    const rows0 = await jsonp(q,"l");
    if(req!==LKREQ) return;
    if(!rows0){ out.innerHTML = `<p class="muted">مش قادر أحمّل الروابط دلوقتي. جرّب تاني بعد شوية.</p>`; return; }
    const ST = await loadStatus();
    if(req!==LKREQ) return;
    const alive = rows0.filter(r=>{ const st=ST[r.url]; return !(st && st.ok===false); });
    const bad = rows0.length - alive.length;
    const altCount = rows0.filter(r=>{ const st=ST[r.url]; return st && st.needsAlternative; }).length;
    const vids = alive.filter(r=>{ const st=ST[r.url]; const k=(st&&st.kind)||ytInfo(r.url).kind; return k!=="other"; });
    const others = alive.filter(r=>{ const st=ST[r.url]; const k=(st&&st.kind)||ytInfo(r.url).kind; return k==="other"; });
    if(!alive.length){ out.innerHTML = `<div class="box"><b>لسه مفيش فيديوهات للجزء ده</b><p class="muted">إحنا بنجمع فيديوهات لكل مادة وصف وفصل، وبتتضاف أول بأول. جرّب تاني بعد يومين، ولو عندك قناة بتفيدك ابعتلنا على واتساب ${esc(S.phone)}.</p></div>`; return; }
    const bySub = {};
    const list = vids.length ? vids : others;
    list.forEach(r=>{ const k=r.subject||"مواد عامة"; (bySub[k]=bySub[k]||[]).push(r); });
    out.innerHTML = Object.keys(bySub).map(sname=>`
      <div class="box lksec"><h3>${esc(sname)}</h3>
      ${bySub[sname].map(r=>vcard(r, ST[r.url])).join("")}
      </div>`).join("")
      + (vids.length?"":`<div class="note">الروابط المتاحة دلوقتي لسه صفحات مصادر مش فيديوهات مباشرة، وبنستبدلها بفيديوهات لكل درس.</div>`)
      + (bad?`<p class="muted"><small>اتشال ${bad} رابط لأنهم مش شغالين دلوقتي${altCount?`، منهم ${altCount} محتاج بديل`:""}، وبنفحصهم كل يوم.</small></p>`:"")
      + `<div class="note">كل رابط بيفتح فيديو أو قائمة تشغيل للدرس نفسه. لو فيديو مش شغال قوللنا على واتساب ${esc(S.phone)}.</div>`;
    out.querySelectorAll(".vcard").forEach(c=>{
      const b=c.querySelector(".vthumb");
      if(!b) return;
      b.onclick=()=>{ const e=c.getAttribute("data-embed"); if(!e) return;
        const f=document.createElement("iframe"); f.src=e+"&autoplay=1"; f.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"; f.allowFullscreen=true; f.loading="lazy";
        c.innerHTML=""; c.appendChild(f); };
    });
  }
}
function pageShell(title, crumb, body){ app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${crumb}</p><h2>${title}</h2>${body}</div>`; }
function complaintPage(sid){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const sel = schools.find(x=>x.id==sid);
  pageShell("✉️ رسالة أو شكوى","شكوى",`<div class="note">⚠️ لا تكتب رقمك القومي ولا بيانات حساسة في النص. ستحصل على رقم متابعة تعرف به حالة الشكوى.</div>
  <div class="box step" id="s1"><b>الخطوة 1 من 3: المدرسة والقسم</b>
   <input id="csq" type="search" placeholder="🔎 اكتب أول حروف من اسم مدرستك" autocomplete="off"><div id="csqres" class="schres"></div>
   <select id="cs"><option value="">-- اختر المدرسة --</option>${schools.map(s=>`<option value="${esc(s.name)}"${sel&&sel.id==s.id?" selected":""}>${esc(s.name)}</option>`).join("")}</select>
   <select id="cd">${depts.map(d=>`<option>${d}</option>`).join("")}</select>
   <button class="btn" type="button" id="n1">التالي</button></div>
  <div class="box step" id="s2" style="display:none"><b>الخطوة 2 من 3: نص الشكوى</b>
   <textarea id="ct" rows="5" maxlength="1000" placeholder="اكتب رسالتك أو شكواك باختصار"></textarea>
   <button class="btn" type="button" id="n2">التالي</button></div>
  <div class="box step" id="s3" style="display:none"><b>الخطوة 3 من 3: إرسال</b><p id="cs3"></p>
   <p class="muted">الاسم ورقم التليفون اختياريان. لو تركتهما فارغين، تُرسل الشكوى بدون بيانات تواصل.</p>
   <label>الاسم (اختياري)</label><input id="cname" maxlength="80" autocomplete="name" value="${esc(v.name||"")}">
   <label>رقم التليفون (اختياري)</label><input id="cphone" type="tel" inputmode="tel" maxlength="15" dir="ltr" autocomplete="tel" value="${esc(v.phone||"")}">
   <button class="btn" type="button" id="cgo">إرسال</button><div id="cst" class="muted"></div></div>`);
  wireSchSearch("csq","csqres",(s)=>{ const cs=document.getElementById("cs"); if(cs) cs.value = s.name; const r=document.getElementById("csqres"); if(r) r.innerHTML=""; });
  const sh=n=>["s1","s2","s3"].forEach((x,i)=>document.getElementById(x).style.display=(i+1===n?"":"none"));
  document.getElementById("n1").onclick=()=>{ if(!document.getElementById("cs").value){document.getElementById("cs").focus();return;} sh(2); };
  document.getElementById("n2").onclick=()=>{ const t=document.getElementById("ct").value.trim(); if(t.length<5){document.getElementById("ct").focus();return;} document.getElementById("cs3").textContent="المدرسة: "+document.getElementById("cs").value+" · القسم: "+document.getElementById("cd").value; sh(3); };
  document.getElementById("cgo").onclick=async()=>{
    const st=document.getElementById("cst"), b=document.getElementById("cgo"); b.disabled=true; st.textContent="جاري الإرسال...";
    try{
      const resp=await fetch(S.visitorsEndpoint,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"complaint",name:document.getElementById("cname").value.trim(),phone:document.getElementById("cphone").value.trim(),email:"",school:document.getElementById("cs").value,dept:document.getElementById("cd").value,text:document.getElementById("ct").value})});
      const t=(await resp.text()).trim();
      if(t.startsWith("ok:")){ const ref=t.slice(3); document.getElementById("s3").innerHTML=`<b>✅ تم استلام شكواك</b><p>رقم المتابعة: <span class="ref">${esc(ref)}</span></p><p class="muted">احتفظ بالرقم. ادخل صفحة «متابعة شكوى» لمعرفة حالتها. لا تظهر بياناتك الشخصية هناك.</p><a class="btn" href="#/track">متابعة الشكوى</a>`; }
      else if(t==="denied"){ st.textContent="⛔ سجل خروجك ثم سجل دخولك من جديد وحاول مرة أخرى."; b.disabled=false; }
      else { st.textContent="⛔ تعذر الإرسال. حاول مرة أخرى، أو راسلنا على واتساب 01111201009."; b.disabled=false; }
    }catch(e){ st.textContent="⛔ تعذر الإرسال. تأكد من الاتصال وحاول مرة أخرى."; b.disabled=false; }
  };
}
function trackPage(){
  pageShell("🔎 متابعة شكوى","متابعة شكوى",`<div class="box"><p>اكتب رقم المتابعة (مثال: C-1A2B3C). يظهر الرقم وحالته فقط.</p><input id="tr" placeholder="رقم المتابعة" maxlength="10" dir="ltr"><button class="btn" type="button" id="tg">عرض الحالة</button><div id="tres"></div></div>`);
  document.getElementById("tg").onclick=async()=>{
    const ref=document.getElementById("tr").value.trim().toUpperCase(), o=document.getElementById("tres");
    if(!/^C-[0-9A-F]{6}$/.test(ref)){ o.innerHTML="<p>الرقم غير صحيح. تأكد من كتابته كما وصلك.</p>"; return; }
    o.innerHTML="<p class='muted'>جاري البحث...</p>";
    const r=await jsonp(S.visitorsEndpoint+"?action=cstatus&ref="+encodeURIComponent(ref),"c");
    if(r&&r.status) o.innerHTML=`<div class="post"><b class="ref">${esc(r.ref)}</b><p>الحالة: <b>${esc(r.status)}</b></p></div>`;
    else if(r==="notfound") o.innerHTML="<p>لا توجد شكوى بهذا الرقم.</p>";
    else o.innerHTML="<p>تعذر الاستعلام الآن. حاول بعد قليل.</p>";
  };
}
function calendarPage(){
  const ev=(S.events||[]).slice().sort((x,y)=>String(x.date).localeCompare(String(y.date)));
  pageShell("📅 التقويم","التقويم",ev.length?`<div class="box"><table class="tbl"><thead><tr><th>التاريخ</th><th>الحدث</th><th>النوع</th></tr></thead><tbody>${ev.map(e=>`<tr><td>${esc(e.date)}</td><td>${esc(e.title)}</td><td>${esc(e.kind||"")}</td></tr>`).join("")}</tbody></table></div>`
  :`<div class="box"><p>مواعيد الامتحانات والإجازات وتقديم رياض الأطفال ستُنشر هنا بعد اعتمادها من الإدارة.</p><p class="muted">لا نعرض أي موعد غير معتمد.</p></div>`);
}
let NW={items:[],src:"all",q:""};
function nwDate(d){ if(!d) return ""; const t=new Date(d); if(isNaN(t)) return String(d).slice(0,10);
  const day=86400000, now=new Date(), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const that=new Date(t.getFullYear(),t.getMonth(),t.getDate()), diff=Math.round((today-that)/day);
  if(diff===0) return "اليوم"; if(diff===1) return "أمس"; if(diff>1&&diff<8) return "قبل "+diff+" أيام";
  return String(t.getDate()).padStart(2,"0")+"/"+String(t.getMonth()+1).padStart(2,"0")+"/"+t.getFullYear(); }
let NWREPEAT={};
function nwCard(it){
  const useImg=it.image&&!NWREPEAT[it.image];
  const img=useImg?`<img class="nwimg" src="${esc(it.image)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`:`<span class="nwimg nwph">📰</span>`;
  return `<a class="nwcard" href="${esc(it.url)}" target="_blank" rel="noopener">${img}<span class="nwtxt"><b>${esc(it.title)}</b><small>${esc(it.excerpt||"")}</small><span class="nwrow"><span class="tag">${esc(it.source||"")}</span><span class="nwdate">${esc(nwDate(it.date))}</span></span></span></a>`;
}
function nwRender(){
  const list=document.getElementById("nwlist"); if(!list) return;
  const q=nrm(NW.q);
  const rows=NW.items.filter(it=>(NW.src==="all"||it.sourceId===NW.src)&&(!q||nrm((it.title||"")+" "+(it.excerpt||"")).indexOf(q)>-1));
  list.innerHTML=rows.length?rows.map(nwCard).join(""):`<p class="muted">لا توجد أخبار مطابقة. جرّب كلمة أخرى أو اختر «كل المصادر».</p>`;
  const m=document.getElementById("nwmeta"); if(m) m.textContent="عدد الأخبار المعروضة: "+rows.length;
}
async function newsPage(){
  pageShell("📰 الأخبار والفعاليات","الأخبار",`${announceBox(DEPTS.pr,false).replace(/<details[\s\S]*<\/details>/,"")}
  <div class="box"><b class="nwh">🗞️ أخبار التعليم من الصحافة</b>
   <p class="muted nwsub">أخبار منشورة على مواقع صحفية ومواقع تعليمية. كل خبر يفتح على مصدره الأصلي، والإدارة لا تعدّل فيه.</p>
   <input id="nws" class="nwsearch" placeholder="ابحث في الأخبار: امتحانات، إجازات، رياض أطفال..." autocomplete="off">
   <div class="bar nwchips" id="nwchips"></div>
   <div id="nwlist"><p class="muted">جاري تحميل الأخبار...</p></div>
   <p class="muted nwmeta" id="nwmeta"></p>
   <div class="note" id="nwblocked"></div></div>`);
  loadFeed(DEPTS.pr);
  let d=null;
  try{ const r=await fetch("news.json?v="+Date.now(),{cache:"no-store"}); d=await r.json(); }catch(e){ d=null; }
  if(!d||!d.items||!d.items.length){ const l=document.getElementById("nwlist"); if(l) l.innerHTML="<p class='muted'>الأخبار مش متاحة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>"; return; }
  const looksArticle=u=>{try{const url=new URL(u);const q=url.pathname+url.search;return /\d{4}-\d{2}-\d{2}/.test(q)||/\/(20\d{2})\//.test(q)||/[?&]p=\d+/.test(q)||/\d{4,}/.test(q);}catch(e){return false;}};
  NW.items=d.items.filter(it=>looksArticle(it.url));
  const ic={}; NW.items.forEach(it=>{ if(it.image) ic[it.image]=(ic[it.image]||0)+1; });
  NWREPEAT={}; Object.keys(ic).forEach(k=>{ if(ic[k]>2) NWREPEAT[k]=1; });
  const names={}; (d.sources||[]).forEach(s=>names[s.id]=s.name);
  const cnt={}; NW.items.forEach(it=>cnt[it.sourceId]=(cnt[it.sourceId]||0)+1);
  const chips=document.getElementById("nwchips");
  if(chips){
    chips.innerHTML=`<button class="chip on" data-src="all">كل المصادر (${NW.items.length})</button>`+
      Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(k=>`<button class="chip" data-src="${esc(k)}">${esc(names[k]||k)} (${cnt[k]})</button>`).join("");
    chips.onclick=e=>{ const b=e.target.closest(".chip"); if(!b) return; NW.src=b.dataset.src;
      Array.from(chips.querySelectorAll(".chip")).forEach(x=>x.classList.toggle("on",x===b)); nwRender(); };
  }
  const s=document.getElementById("nws");
  if(s) s.oninput=()=>{ NW.q=s.value; nwRender(); };
  const bl=(d.sources||[]).filter(x=>x.status==="blocked"||x.status==="empty");
  const bb=document.getElementById("nwblocked");
  if(bb){ if(bl.length) bb.innerHTML="ℹ️ مصادر لم نتمكن من قراءتها آليًا: "+bl.map(x=>esc(x.name)+(x.note?" ("+esc(x.note)+")":"")).join(" · ")+". الأخبار المنشورة على فيسبوك مش بتظهر هنا."; else bb.style.display="none"; }
  nwRender();
}
function arNorm(s){ return String(s||"").replace(/[\u064B-\u0652\u0640]/g,"").replace(/[أإآٱ]/g,"ا").replace(/ى/g,"ي").replace(/ئ/g,"ي").replace(/ؤ/g,"و").replace(/ة/g,"ه").replace(/\s+/g," ").trim().toLowerCase(); }
const FM={items:[],q:"",cat:"all"};
function fmRender(){
  const box=document.getElementById("fmlist"); if(!box) return;
  const q=arNorm(FM.q);
  const rows=FM.items.filter(it=>{
    if(FM.cat!=="all" && it.cat!==FM.cat) return false;
    if(!q) return true;
    const t=arNorm(it.title)+" "+arNorm(it.catName)+" "+arNorm(it.source||"");
    return t.includes(q) || arNorm(it.title).split(" ").some(w=>w.startsWith(q));
  });
  box.innerHTML=rows.length?rows.map(it=>`<a class="sc" href="${esc(it.url)}" target="_blank" rel="noopener"><span><b>${esc(it.title)}</b><br><small>${esc(it.catName)} · ${it.trust==="official"?`<span class="fmb ok">رسمي</span>`:`<span class="fmb">غير رسمي</span>`} · ${esc(it.host)}</small></span><span>فتح PDF ←</span></a>`).join(""):`<p class="muted">مفيش نموذج مطابق. جرّب كلمة تانية أو اختر «كل الأقسام».</p>`;
  const m=document.getElementById("fmmeta"); if(m) m.textContent="عدد النماذج المعروضة: "+rows.length;
}
async function libraryPage(){
  pageShell("🗃️ النماذج الجاهزة للطباعة","النماذج",`<div class="note">نماذج PDF جاهزة للطباعة (طلب إجازة، مأمورية، استمارات، مخازن، نماذج طلابية). كل نموذج بيفتح من مصدره الأصلي على الإنترنت، والإدارة مش بتحمّل نسخة على السيرفر. اللي مكتوب جنبه «رسمي» معناه إنه على موقع حكومي أو جامعي (gov.eg / edu.eg)، وغير كده اتظبط من موقع آخر.</div>
  <div class="box"><b>🔎 دوّر على النموذج</b>
   <input id="fms" class="nwsearch" placeholder="اكتب اسم النموذج: إجازة، مأمورية، 170، قيد، تحويل..." autocomplete="off">
   <div class="bar nwchips" id="fmchips"></div>
   <div id="fmlist"><p class="muted">جاري تحميل النماذج...</p></div>
   <p class="muted nwmeta" id="fmmeta"></p>
   <div class="note" id="fmblocked"></div></div>`);
  let d=null;
  try{ const r=await fetch("forms.json?v="+Date.now(),{cache:"no-store"}); d=await r.json(); }catch(e){ d=null; }
  const L=(d&&d.items&&d.items.length)?d.items:null;
  if(!L){
    const box=document.getElementById("fmlist");
    if(box) box.innerHTML=(S.library&&S.library.length)?S.library.map(x=>`<p><a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)}</a></p>`).join(""):"<p class='muted'>قائمة النماذج مش متاحة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>";
    return;
  }
  FM.items=L; FM.cat="all";
  const cnt={}; L.forEach(it=>cnt[it.cat]=(cnt[it.cat]||0)+1);
  const names={}; (d.cats||[]).forEach(c=>names[c.id]=c.name);
  const chips=document.getElementById("fmchips");
  if(chips){
    chips.innerHTML=`<button class="chip on" data-cat="all">كل الأقسام (${L.length})</button>`+
      Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(k=>`<button class="chip" data-cat="${esc(k)}">${esc(names[k]||k)} (${cnt[k]})</button>`).join("");
    chips.onclick=e=>{ const b=e.target.closest(".chip"); if(!b) return; FM.cat=b.dataset.cat;
      Array.from(chips.querySelectorAll(".chip")).forEach(x=>x.classList.toggle("on",x===b)); fmRender(); };
  }
  const s=document.getElementById("fms"); if(s) s.oninput=()=>{ FM.q=s.value; fmRender(); };
  const bl=((d.sources||[]).filter(x=>x.status==="unreachable"));
  const bb=document.getElementById("fmblocked");
  if(bb){ if(bl.length) bb.innerHTML="ℹ️ مصادر رسمية مش مفتوحة للقراءة الآلية دلوقتي: "+bl.map(x=>esc(x.note||x.url)).join(" · ")+". بنحاول تاني كل يوم."; else bb.style.display="none"; }
  fmRender();
}
const NT={items:[],q:"",stage:"",grade:0,term:0};
function ntRender(){
  const box=document.getElementById("ntlist"); if(!box) return;
  const q=arNorm(NT.q);
  const rows=NT.items.filter(it=>{
    if(NT.stage && it.stage!==NT.stage) return false;
    if(NT.grade && Number(it.grade)!==NT.grade) return false;
    if(NT.term && Number(it.term)!==NT.term) return false;
    if(!q) return true;
    const t=arNorm(it.title)+" "+arNorm(it.host||"");
    return t.includes(q) || arNorm(it.title).split(" ").some(w=>w.startsWith(q));
  });
  box.innerHTML=rows.length?rows.map(it=>`<a class="sc" href="${esc(it.url)}" target="_blank" rel="noopener"><span><b>${esc(it.title)}</b><br><small>${esc(it.stage||"")}${it.grade?" · الصف "+it.grade:""}${it.term?" · الترم "+(it.term===2?"الثاني":"الأول"):""} · ${esc(it.host||"")}${it.trust==="verified"?" · <span class=\"fmb ok\">مراجعة</span>":""}</small></span><span>فتح ←</span></a>`).join(""):`<p class="muted">مفيش مذكرة مطابقة للاختيار ده. جرّب مرحلة أو صف تاني.</p>`;
  const m=document.getElementById("ntmeta"); if(m) m.textContent="عدد المذكرات المعروضة: "+rows.length;
}
async function notesPage(){
  pageShell("📚 المذكرات والملخصات","المذكرات",`<div class="note">مذكرات وملخصات ومراجعات للطلبة، مقسّمة بالمرحلة والصف والترم. كل مذكرة بتفتح على صفحتها عند صاحبها الأصلي (الموقع مش بيستضيف نسخة)، والملفات بتطلع PDF أو Word زي ما المصدر نشرها.</div>
  <div class="box lkbox">
    <label>المرحلة</label>
    <select id="ntStg"><option value="">كل المراحل</option><option>ابتدائي</option><option>إعدادي</option><option>ثانوي</option></select>
    <label>الصف</label>
    <select id="ntGr"><option value="">كل الصفوف</option>${[1,2,3,4,5,6].map(g=>`<option value="${g}">الصف ${g}</option>`).join("")}</select>
    <label>الترم</label>
    <select id="ntTr"><option value="">كل الترمين</option><option value="1">الترم الأول</option><option value="2">الترم الثاني</option></select>
    <input id="nts" class="nwsearch" placeholder="ابحث: رياضيات، لغة عربية، علوم..." autocomplete="off">
    <div id="ntlist"><p class="muted">جاري تحميل المذكرات...</p></div>
    <p class="muted nwmeta" id="ntmeta"></p>
    <div class="note" id="ntblocked"></div></div>`);
  let d=null;
  try{ const r=await fetch("notes.json?v="+Date.now(),{cache:"no-store"}); d=await r.json(); }catch(e){ d=null; }
  if(!d||!d.items||!d.items.length){ const l=document.getElementById("ntlist"); if(l) l.innerHTML="<p class='muted'>قائمة المذكرات مش متاحة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>"; return; }
  NT.items=d.items; NT.stage=""; NT.grade=0; NT.term=0; NT.q="";
  const st=document.getElementById("ntStg"), gr=document.getElementById("ntGr"), tr=document.getElementById("ntTr"), se=document.getElementById("nts");
  if(st) st.onchange=()=>{ NT.stage=st.value; ntRender(); };
  if(gr) gr.onchange=()=>{ NT.grade=Number(gr.value)||0; ntRender(); };
  if(tr) tr.onchange=()=>{ NT.term=Number(tr.value)||0; ntRender(); };
  if(se) se.oninput=()=>{ NT.q=se.value; ntRender(); };
  const bl=((d.sources||[]).filter(x=>x.status==="unreachable"));
  const bb=document.getElementById("ntblocked");
  if(bb){ if(bl.length) bb.innerHTML="ℹ️ مصادر مش مفتوحة للقراءة الآلية دلوقتي: "+bl.map(x=>esc(x.note||x.url)).join(" · ")+". بنحاول تاني كل يوم.";
    else bb.style.display="none"; }
  ntRender();
}
async function examsPage(){
  pageShell("📝 نماذج استرشادية — الصف الأول الثانوي","نماذج استرشادية",`<div class="note">نماذج امتحانات الصف الأول الثانوي الأزهري (نظام البكالوريا) — الفصل الدراسي الأول، من قطاع المعاهد الأزهرية. الملفات محفوظة على الموقع نفسه، وكل نموذج بيتفتح أو بيتحمّل على طول.</div>
  <div class="box"><b>🔎 دوّر بسرعة</b>
   <input id="exs" class="nwsearch" placeholder="اكتب اسم المادة: قرآن، هندسة، بلاغة، فلسفة..." autocomplete="off">
   <div class="bar nwchips" id="exchips"></div>
   <p class="muted nwmeta" id="exmeta"></p></div>
  <div id="exlist"><p class="muted">جاري تحميل النماذج...</p></div>`);
  let d=null;
  try{ const r=await fetch("exams.json?v="+Math.floor(Date.now()/600000),{cache:"default"}); d=await r.json(); }catch(e){ d=null; }
  const w=document.getElementById("exlist");
  if(!d||!d.subjects||!d.subjects.length){ if(w) w.innerHTML="<p class='muted'>قائمة النماذج مش متاحة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>"; return; }
  const EXS=d.subjects, se=document.getElementById("exs");
  function exRender(){
    const q=arNorm(se?se.value:"");
    const list=EXS.map(s=>({s:s,items:q?s.items.filter(it=>arNorm(it.t).includes(q)):s.items})).filter(x=>x.items.length);
    const box=document.getElementById("exlist");
    box.innerHTML=list.length?list.map(({s,items})=>`<div class="box"><b>${esc(s.icon||"")} ${esc(s.name)} <span class="muted">(${items.length} ${items.length===1?"نموذج":"نماذج"})</span></b>
      <div class="grid">${items.map(it=>`<a class="sc" href="${esc(it.f)}" download target="_blank" rel="noopener"><span><b>${esc(it.t)}</b><br><small>PDF · ${it.kb?Math.round(it.kb/102.4)/10+" ميجا":"ملف"}</small></span><span>تحميل ←</span></a>`).join("")}</div></div>`).join("")
      :`<p class="muted">مفيش مادة مطابقة. جرّب كلمة تانية.</p>`;
    const m=document.getElementById("exmeta");
    if(m) m.textContent=`${EXS.length} مادة · ${EXS.reduce((n,s)=>n+s.items.length,0)} نموذج — ${d.grade||""} · ${d.term||""}`;
  }
  if(se) se.oninput=exRender;
  exRender();
}
function faqPage(){
  const F=S.faq||[];
  pageShell("❓ دليل الإجراءات والأسئلة الشائعة","الأسئلة الشائعة",F.map(x=>`<details class="box"><summary><b>${esc(x.q)}</b></summary><p>${esc(x.a)}</p></details>`).join("")+`<div class="note">الأوراق المطلوبة لكل إجراء (نقل، قيد، غيره) ستُضاف هنا بعد اعتمادها من الإدارة. لا نكتب شروطا غير مؤكدة.</div>`);
}
function govPage(){
  pageShell("🔗 خدمات الوزارة الرسمية","خدمات الوزارة",`<div class="note">هذه روابط لمواقع رسمية خارجية. نتائج الطلاب وغيابهم تُعرض هناك فقط وليس على هذا الموقع.</div>${(S.gov||[]).map(x=>`<a class="sc" href="${esc(x.url)}" target="_blank" rel="noopener"><span><b>${esc(x.t)}</b><br><small>${esc(x.d)}</small></span><span>فتح ←</span></a>`).join("")}`);
}
async function directorPage(){
  const v=JSON.parse(localStorage.getItem("visitor")||"{}");
  pageShell("📊 لوحة مدير الإدارة","لوحة المدير",`<div id="dsh"><p class="muted">جاري التحميل...</p></div>`);
  const d=await jsonp(S.visitorsEndpoint+"?"+new URLSearchParams({action:"dash",name:v.name||"",phone:v.phone||"",email:v.email||""}).toString(),"d");
  const o=document.getElementById("dsh");
  if(d==="denied"){ o.innerHTML="<div class='note'>⛔ هذه الصفحة لمدير الإدارة فقط. اطلب الصلاحية بالتسجيل بقسم «مدير الإدارة».</div>"; return; }
  if(!d||typeof d!=="object"){ o.innerHTML="<p>تعذر التحميل الآن.</p>"; return; }
  o.innerHTML=`<div class="grid"><div class="box"><b>${d.visitors}</b><br>زائر مسجل</div><div class="box"><b>${d.teacherFiles}</b><br>ملف مرفوع من المعلمين</div><div class="box"><b>${d.pendingCoord}</b><br>طلب تنسيق بانتظار المراجعة</div>
  <div class="box"><b>${d.complaints.r}</b><br>شكوى جديدة</div><div class="box"><b>${d.complaints.v}</b><br>قيد المراجعة</div><div class="box"><b>${d.complaints.a}</b><br>تم الرد</div></div>
  <h2>الطلبات المتأخرة (3 أيام أو أكثر)</h2>${d.delayed.length?`<table class="tbl"><thead><tr><th>الرقم</th><th>القسم</th><th>الحالة</th><th>أيام</th></tr></thead><tbody>${d.delayed.map(x=>`<tr><td dir="ltr">${esc(x.ref)}</td><td>${esc(x.dept)}</td><td>${esc(x.status)}</td><td>${x.days}</td></tr>`).join("")}</tbody></table>`:"<p>لا توجد طلبات متأخرة.</p>"}
  <div class="note">أرقام إجمالية فقط. لا تظهر أسماء أو ملفات طلاب أو نصوص الشكاوى.</div>`;
}
function pay(){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / الصرف والحوافز</p><h2>قسم الصرف الإلكتروني للعاملين</h2>
  <div class="note">هذا القسم للمعلومات والاستفسارات فقط. لا توجد أي عمليات دفع على الموقع.</div>
  ${announceBox(DEPTS.pay,false)}
  <div class="box"><b>📅 مواعيد الصرف</b><table class="tbl"><tbody>${(S.payDates||[]).map(d=>`<tr><td>${d.item}</td><td>${d.when}</td></tr>`).join("")}</tbody></table></div>
  <div class="grid"><div class="box"><b>❓ سؤال عن الحوافز أو المستحقات</b><p>لجميع العاملين.</p>${btn("pay_question","اسأل الآن")}</div>
  <div class="box"><b>⏱️ معلمو أجر وحصة</b><p>اسأل هل تم صرف شهورك.</p>${btn("hourly_check","استعلام الحصة")}</div></div></div>`;
  wireAnnounce(DEPTS.pay,false);
}
/* ───────── شاشة أول فتح: انت مين؟ ───────── */
function roleGate(){
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${esc(S.name)}</h1><p>انت مين؟ اختار عشان نعرض لك اللي يخصك</p></div></div>
  <div class="wrap">
   <div class="choose">
    <a class="choice" href="#/join/student"><span class="cic">🎓</span><b>طالب</b><small>اسمك ومدرستك — التليفون والجيميل اختياري</small></a>
    <a class="choice" href="#/join/parent"><span class="cic">👪</span><b>ولي أمر</b><small>مدارس أولادك — تقدر تضيف أكتر من ابن</small></a>
    <a class="choice" href="#/join/staff"><span class="cic">🧾</span><b>من العاملين</b><small>إداري أو معلم أو عامل أو حارس أمن — تحقق بالرقم القومي</small></a>
   </div>
   ${(()=>{ const p=loadProfile(); return p&&p.name?`<div class="box"><b>👋 انت سجلت قبل كده على الجهاز ده</b><p class="muted">${esc(p.name)} — ${esc(ROLE_AR[p.role]||"")}. مش محتاج تسجل تاني.</p><p><button class="btn" type="button" id="resume">دخول على طول</button></p></div>`:""; })()}
   <div class="note">بعد ما تختار وتدخل، هتشوف مدرستك (أو مدارس أولادك) والخدمات العامة. أقسام الإدارة والعاملين بتفتح للموظفين بعد التحقق من الرقم القومي فقط.</div>
   <p class="muted">الموقع الرسمي: <span dir="ltr">${esc(location.host)}</span> — متدخلش رقمك القومي في أي صفحة تانية.</p>
  </div>`;
  const rb = document.getElementById("resume");
  if(rb) rb.onclick = ()=>{ const p = loadProfile(); if(!p) return; saveSess(p); location.hash="#/"; route(); };
}
function schoolSelectHtml(id){
  const opts = schools.slice().sort((a,b)=>String(a.name).localeCompare(String(b.name),"ar"))
    .map(s=>`<option value="${s.id}">${esc(s.name)} — ${esc(s.stage||"")}${s.village?" — "+esc(s.village):""}</option>`).join("");
  return `<select id="${id}"><option value="">— اختر المدرسة —</option>${opts}</select>`;
}
let KID_N = 0;
function addKidRow(){
  const box = document.getElementById("kids"); if(!box) return;
  KID_N++;
  const row = document.createElement("div");
  row.className = "kid";
  row.innerHTML = `<input id="kn${KID_N}" placeholder="اسم الابن (اختياري)" maxlength="80">${schoolSelectHtml("ks"+KID_N)}<button class="btn sm rm" type="button">حذف</button>`;
  row.querySelector(".rm").onclick = ()=>row.remove();
  box.appendChild(row);
}
function joinForm(role){
  if(["student","parent","staff"].indexOf(role)<0) role="student";
  const isS=role==="student", isP=role==="parent", isT=role==="staff";
  let _v={}; try{ _v=JSON.parse(localStorage.getItem("visitor")||"{}")||{}; }catch(e){}
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${ROLE_AR[role]}</h1><p>${isS?"سجّل باسمك واختار مدرستك":isP?"سجّل وحدّد مدارس أولادك":"سجّل بياناتك للتحقق"}</p></div></div>
  <div class="wrap"><div class="box reg">
   <form id="jf">
    <label>الاسم <span class="req">*</span></label><input id="jname" required maxlength="80" autocomplete="name" value="${esc(_v.name||"")}">
    <label>رقم التليفون ${isT?"(اختياري، وبيساعد التحقق)":"(اختياري)"}</label><input id="jphone" type="tel" inputmode="tel" maxlength="15" autocomplete="tel" value="${esc(_v.phone||"")}">
    <label>الجيميل (اختياري)</label><input id="jemail" type="email" maxlength="80" autocomplete="email" value="${esc(_v.email||"")}">
    ${isS?`<label>مدرستك <span class="req">*</span></label>${schoolSelectHtml("jschool")}`:""}
    ${isP?`<label>أولادك ومدارسهم <span class="req">*</span></label><div id="kids"></div><p><button class="btn sm" type="button" id="addkid">+ إضافة ابن تاني</button></p>`:""}
    ${isT?`<label>الرقم القومي (١٤ رقم)</label><input id="jnid" inputmode="numeric" maxlength="14" dir="ltr" placeholder="14 رقم">
    <p class="muted" style="margin:0"><a href="#" id="dobtog">مالكش رقم قومي مسجّل عندنا؟ أكّد بتاريخ الميلاد بدلًا منه</a></p>
    <div id="dobbox" style="display:none"><label>تاريخ الميلاد (كما هو مسجّل عندنا)</label><input id="jdob" type="date" dir="ltr"></div>`:""}
    <p><button class="btn" type="submit" id="jgo">${isT?"تحقق ودخول":"دخول"}</button></p>
    <div id="jstat" class="muted"></div>
   </form>
   <div class="note">${isT?"الرقم القومي بيتبعت لمكان مقفول للمقارنة بقاعدة بيانات العاملين، والرد نعم أو لا بس — مش بيظهر ولا بيتحفظ في الموقع.":"بياناتك بتوصل للإدارة فقط. الموقع العام مش بيعرض أي بيانات شخصية."}</div>
   <p class="muted"><a href="#/">رجوع للاختيار</a></p>
  </div></div>`;
  if(isP){ KID_N=0; addKidRow(); document.getElementById("addkid").onclick=()=>addKidRow(); }
  if(isT){ const t=document.getElementById("dobtog"); if(t) t.onclick=e=>{ e.preventDefault(); const b=document.getElementById("dobbox"); b.style.display = b.style.display==="none"?"":"none"; }; }
  document.getElementById("jf").onsubmit=e=>{ e.preventDefault(); submitJoin(role); };
}
function parseMaybeJson(t){ try{ return JSON.parse(t); }catch(e){ return null; } }
async function verifyStaffOnline(name, phone, nid, dob){
  const cfg = (window.AUTH && window.AUTH.staffVerify) || {};
  if(!cfg.enabled || !S.visitorsEndpoint) return {status:"disabled"};
  const action = cfg.action || "verifyStaff";
  /* ١) POST أولًا: الرقم القومي مبيبقاش في الـ URL */
  try{
    const r = await fetch(S.visitorsEndpoint, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"},
      body: JSON.stringify({action:action, name:name, phone:phone, nid:nid, dob:dob||""})});
    if(r.ok){
      const j = parseMaybeJson(await r.text());
      if(j && typeof j==="object") return j.ok ? {status:"ok", dept:j.dept||"", level:j.level||"staff", token:j.token||""} : {status:"no"};
    }
  }catch(e){}
  /* ٢) بديل JSONP لو الـ endpoint مش بيسمح بقراءة رد الـ POST */
  try{
    const u = S.visitorsEndpoint+"?"+new URLSearchParams({action:action, name:name, phone:phone, nid:nid, dob:dob||""}).toString();
    const j = await jsonp(u, "vs");
    if(j && typeof j==="object") return j.ok ? {status:"ok", dept:j.dept||"", level:j.level||"staff", token:j.token||""} : {status:"no"};
  }catch(e){}
  return {status:"error"};
}
function schoolName(id){ const s=schools.find(x=>String(x.id)===String(id)); return s?s.name:""; }
function postRegister(v){
  if(!S.visitorsEndpoint) return;
  try{ fetch(S.visitorsEndpoint,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain"},
    body:JSON.stringify(Object.assign({action:"register", ts:new Date().toISOString()}, v))}).catch(()=>{}); }catch(e){}
}
function submitJoin(role){
  const name = document.getElementById("jname").value.trim();
  const phone = document.getElementById("jphone").value.trim();
  const email = document.getElementById("jemail").value.trim();
  const stat = document.getElementById("jstat");
  const say = (t)=>{ if(stat) stat.textContent = t; };
  if(name.length<3){ say("اكتب اسمك بالكامل."); return; }
  if(role==="student"){
    const sid = document.getElementById("jschool").value;
    if(!sid){ say("اختار مدرستك من القائمة."); return; }
    saveSess({role:"student", name:name, phone:phone, email:email, schools:[sid], ts:new Date().toISOString()});
    postRegister({name:name, phone:phone, email:email, dept:"", role:"طالب", school:schoolName(sid), via:"gate-student"});
    location.hash = "#/school/"+sid+"/student"; return;
  }
  if(role==="parent"){
    const kids=[], ids=[];
    document.querySelectorAll("#kids .kid").forEach(r=>{
      const kn = r.querySelector("input").value.trim();
      const ks = r.querySelector("select").value;
      if(ks){ kids.push({n:kn, sid:ks}); if(ids.indexOf(ks)<0) ids.push(ks); }
    });
    if(!kids.length){ say("حدّد مدرسة لابنك على الأقل."); return; }
    saveSess({role:"parent", name:name, phone:phone, email:email, schools:ids, kids:kids, ts:new Date().toISOString()});
    postRegister({name:name, phone:phone, email:email, dept:"", role:"ولي أمر", school:ids.map(schoolName).join(" / "), via:"gate-parent"});
    location.hash = "#/"; return;
  }
  /* من العاملين: التحقق في مكان مقفول، والرد نعم/لا بس */
  const nid = (document.getElementById("jnid").value||"").replace(/\D/g,"");
  const dobEl = document.getElementById("jdob");
  const dob = dobEl ? dobEl.value : "";
  const cfg = (window.AUTH && window.AUTH.staffVerify) || {};
  const minLen = cfg.minIdLength || 14;
  if(!nid && !dob){ say("اكتب رقمك القومي، أو أكّد بتاريخ ميلادك."); return; }
  if(nid && nid.length!==minLen){ say("الرقم القومي لازم يكون "+minLen+" رقم. راجع شؤون العاملين لو الرقم ناقص."); return; }
  const go = document.getElementById("jgo");
  if(go){ go.disabled = true; go.textContent="جاري التحقق..."; }
  say("بنتحقق من الرقم القومي...");
  verifyStaffOnline(name, phone, nid, dob).then(res=>{
    if(go){ go.disabled=false; go.textContent="تحقق ودخول"; }
    if(res.status==="ok"){
      saveSess({role:"staff", name:name, phone:phone, email:email, schools:[],
        staff:{verified:true, dept:res.dept, level:res.level, token:res.token, at:new Date().toISOString()}, ts:new Date().toISOString()});
      location.hash = "#/"; return;
    }
    if(res.status==="no"){ say("❌ بياناتك مش مطابقة لبيانات العاملين عندنا. راجع بياناتك مع شؤون العاملين، أو قدّم شكوى من باب «شكاوى من لم يستطيعوا التسجيل»."); const st2=document.getElementById("jstat"); if(st2){ st2.insertAdjacentHTML("afterend", `<p><a class="btn" href="#/staffhelp">فتح باب «شكاوى من لم يستطيعوا التسجيل»</a></p>`); } return; }
    if(res.status==="disabled"){
      saveSess({role:"staff", name:name, phone:phone, email:email, schools:[],
        staff:{verified:false, pending:true, at:new Date().toISOString()}, ts:new Date().toISOString()});
      postRegister({name:name, phone:phone, email:email, dept:"", role:"من العاملين", via:"gate-staff-pending", note:"التحقق بالرقم القومي غير مفعّل — طلب صلاحية"});
      say("⏳ التحقق بالرقم القومي لسه مش مفعّل على النظام، فمفيش أي صلاحية بتفتح دلوقتي. طلبك اتحفظ للإدارة.");
      setTimeout(()=>{ location.hash="#/"; }, 1400); return;
    }
    say("⚠️ تعذر التحقق دلوقتي (مشكلة اتصال). جرّب تاني بعد شوية.");
  }).catch(()=>{ if(go){go.disabled=false;go.textContent="تحقق ودخول";} say("⚠️ تعذر التحقق دلوقتي. جرّب تاني."); });
}
/* باب عام: شكاوى من لم يستطيعوا التسجيل (معلم/إداري/عامل) — بدون رقم قومي */
function staffHelpPage(){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>شكاوى من لم يستطيعوا التسجيل</h1><p>للمعلمين والإداريين والعمال اللي التحقق بتاعهم فشل</p></div></div>
  <div class="wrap"><div class="note">الباب ده مفتوح للجميع ومش بيطلب رقم قومي. لو انت معلم أو إداري أو عامل والتحقق من رقمك فشل، اكتب شكوتك هنا وهتتحول لنظام الشكاوى، وهيوصلك رقم متابعة. مش لازم تسجل دخول.</div>
  <div class="box"><label>اسمك (اختياري)</label><input id="shn" value="${esc(v.name||"")}" maxlength="80">
   <label>رقم تليفونك (اختياري)</label><input id="shp" type="tel" inputmode="tel" maxlength="15" value="${esc(v.phone||"")}">
   <label>مدرستك أو جهة عملك</label><input id="shs" maxlength="80" placeholder="اسم المدرسة أو الإدارة">
   <label>نوع المشكلة</label><select id="shk">
     <option>رقمي القومي غير مسجل</option>
     <option>رقمي مسجل بأكثر من صف (مكرر)</option>
     <option>بياناتي (الاسم أو تاريخ الميلاد) غير مطابقة</option>
     <option>مشكلة أخرى في التسجيل</option>
   </select>
   <label>تفاصيل الشكوى <span class="req">*</span></label><textarea id="sht" rows="5" maxlength="1000" placeholder="اكتب مشكلتك باختصار"></textarea>
   <p><button class="btn" type="button" id="shgo">إرسال الشكوى</button></p>
   <div id="shst" class="muted"></div>
   <div class="note">⚠️ متكتبش رقمك القومي في نص الشكوى. لو محتاج تتأكد من بياناتك، كلّم شؤون العاملين.</div>
  </div>
  <p class="muted"><a href="#/">رجوع للاختيار</a></p></div>`;
  document.getElementById("shgo").onclick = async ()=>{
    const name=document.getElementById("shn").value.trim(), phone=document.getElementById("shp").value.trim();
    const school=document.getElementById("shs").value.trim(), kind=document.getElementById("shk").value;
    const text=document.getElementById("sht").value.trim(), st=document.getElementById("shst");
    if(text.length<5){ st.textContent="اكتب تفاصيل المشكلة."; return; }
    const b=document.getElementById("shgo"); b.disabled=true; st.textContent="جاري الإرسال...";
    try{
      const resp=await fetch(S.visitorsEndpoint,{method:"POST",headers:{"Content-Type":"text/plain"},
        body:JSON.stringify({action:"complaint",name:name,phone:phone,email:"",school:school,dept:"شكاوى من لم يستطيعوا التسجيل",kind:kind,text:"["+kind+"] "+text})});
      const t=(await resp.text()).trim();
      if(t.startsWith("ok:")){
        const ref=t.slice(3);
        st.innerHTML=`✅ تم استلام شكوتك. رقم المتابعة: <b class="ref">${esc(ref)}</b> — احتفظ بيه وتابعه من <a href="#/track">متابعة شكوى</a>.`;
        b.textContent="تم الإرسال"; b.disabled=true;
      } else { st.textContent="⛔ تعذر الإرسال. جرّب تاني، أو راسلنا على واتساب "+S.phone+"."; b.disabled=false; }
    }catch(e){ st.textContent="⛔ تعذر الإرسال. تأكد من الاتصال وجرّب تاني."; b.disabled=false; }
  };
}
function loadSchoolContacts(s){
  const box = document.getElementById("scontact"); if(!box) return;
  const st = sess();
  if(!st || !st.staff || !st.staff.token){ box.innerHTML = `<p class="muted">📞 أرقام الاتصال بتظهر للموظفين بعد التحقق من الرقم القومي.</p>`; return; }
  box.innerHTML = `<p class="muted">جاري تحميل بيانات الاتصال...</p>`;
  fetch(S.visitorsEndpoint,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"schoolInfo", school:s.name, token:st.staff.token})})
    .then(r=>r.ok?r.json():null).then(j=>{
      if(j && j.ok){
        const rows=[["👤 مدير المدرسة",j.principal],["📞 واتساب المدير",j.phone],["🆘 مسؤول الأزمات",j.crisis],["📞 واتساب الأزمات",j.cphone]].filter(r=>r[1]);
        box.innerHTML = rows.length?`<table class="tbl"><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td dir="ltr">${esc(r[1])}</td></tr>`).join("")}</tbody></table>`:`<p class="muted">مفيش بيانات اتصال مسجّلة للمدرسة دي.</p>`;
      } else box.innerHTML = `<p class="muted">📞 بيانات الاتصال مش متاحة دلوقتي. جرّب بعد شوية.</p>`;
    }).catch(()=>{ box.innerHTML = `<p class="muted">📞 تعذر تحميل بيانات الاتصال.</p>`; });
}
/* واجهة تعديل مكان الموظف — للموظف المتحقق فقط، والتعديل على مكانه هو بس */
function staffMoveBox(){
  const st = sess();
  if(!isStaff() || !st.staff.token) return;
  const host = app.querySelector(".wrap"); if(!host) return;
  const box = document.createElement("div");
  box.className = "box";
  box.innerHTML = `<b>🔁 تعديل مكاني</b>
   <p class="muted">انت مسجّل كموظف متحقق. تقدر تعدّل مدرستك انت بس، وكل تعديل بيتسجل في سجل النقل باسمك ووقته.</p>
   <select id="mvto"><option value="">— اختر المدرسة الجديدة —</option>${schools.map(x=>`<option value="${esc(x.name)}">${esc(x.name)} — ${esc(x.stage||"")}</option>`).join("")}</select>
   <p><button class="btn" type="button" id="mvgo">تسجيل النقل</button></p><div id="mvst" class="muted"></div>`;
  host.appendChild(box);
  document.getElementById("mvgo").onclick = async ()=>{
    const to = document.getElementById("mvto").value, out = document.getElementById("mvst"), b = document.getElementById("mvgo");
    if(!to){ out.textContent = "اختار المدرسة الجديدة."; return; }
    b.disabled = true; out.textContent = "جاري الإرسال...";
    try{
      const r = await fetch(S.visitorsEndpoint,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"staffMove", token:st.staff.token, toSchool:to})});
      const j = await r.json();
      if(j && j.ok){ out.textContent = j.pending ? ("✅ "+(j.message||"تم تسجيل طلب النقل قيد الاعتماد.")) : ("✅ تم نقل مكانك من "+j.from+" إلى "+j.to+"."); }
      else out.textContent = "⛔ "+((j&&j.message)||"تعذر تنفيذ النقل.");
    }catch(e){ out.textContent = "⛔ تعذر الاتصال. جرّب تاني."; }
    b.disabled = false;
  };
}
function mySchools(){
  const st = sess(), ids = mySchoolIds();
  if(!ids.length){ location.hash = "#/role/"+(st&&st.role==="parent"?"parent":"student"); return; }
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / مدرستي</p><h2>مدرستي</h2>
  <div class="grid">${ids.map(id=>{ const s=schools.find(x=>String(x.id)===String(id)); return s?`<a class="tile" href="#/school/${s.id}/${st.role}"><div class="ic">🏫</div><b>${esc(s.name)}</b><small>${esc(s.stage||"")}${s.village?" · "+esc(s.village):""}</small></a>`:""; }).join("")}</div>
  <div class="note">انت بتشوف مدارسك بس. لو محتاج تضيف مدرسة تانية، سجّل من الأول.</div></div>`;
}
function blockedPage(id){
  const s = SECTION_BY_ID[id]||{n:"القسم"};
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a></p>
  <div class="box"><h2>🔒 ${esc(s.n||"")}</h2>
  <p>القسم ده للموظفين بعد التحقق من الرقم القومي.</p>
  ${isStaff()?`<p class="muted">انت داخل كموظف، لكن القسم ده محتاج صلاحية مدير الإدارة.</p>`:`<p><a class="btn" href="#/join/staff">تسجيل كموظف</a></p>`}
  <p class="muted"><a href="#/">رجوع للرئيسية</a></p></div></div>`;
}
function blockedSchool(s){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a></p>
  <div class="box"><h2>🔒 ${esc(s.name)}</h2>
  <p>انت بتشوف مدرستك انت بس (أو مدارس أولادك لو ولي أمر).</p>
  <p><a class="btn" href="#/">رجوع للرئيسية</a></p></div></div>`;
}

async function loadTicker(){
  const tk=document.getElementById("tk"); if(!tk||!S.visitorsEndpoint) return;
  const names=Object.values(DEPTS);
  const all=(await Promise.all(names.map(d=>jsonp(S.visitorsEndpoint+"?dept="+encodeURIComponent(d),"t").then(r=>(r||[]).map(p=>({...p,dept:d}))))) ).flat();
  all.sort((x,y)=>new Date(y.time)-new Date(x.time));
  const top=all.filter(p=>p.text&&!/تجرب/.test(p.text)).slice(0,10);
  const items=top.length?top.map(p=>`<span><b>${esc(p.dept)}:</b>${esc(p.text.replace(/\s+/g," ").slice(0,140))}</span>`).join(""):"<span>أهلا بك في بوابة إدارة العياط التعليمية. ستظهر هنا آخر إعلانات الأقسام.</span>";
  tk.innerHTML=items+items;
  tk.style.animationDuration=Math.max(25,top.length*9)+"s";
}
function route(){
  const s = sess();
  const h = location.hash.replace(/^#\/?/,"").split("/");
  document.body.classList.toggle("regpage", !s && (h[0] === "register" || h[0] === "join"));
  /* شاشات التسجيل مفتوحة قبل الدخول — واللي مسجل قبل كده مش بيتطلب منه يسجل تاني */
  if (h[0] === "register") return roleGate();
  if (h[0] === "join") {
    const unverifiedStaff = !!(s && s.role==="staff" && !(s.staff && s.staff.verified===true));
    if(s && !(unverifiedStaff && h[1]==="staff")){ location.replace("#/"); return; }
    return joinForm(h[1]||"student");
  }
  if(h[0]==="staffhelp") return staffHelpPage();
  if (!s && !h[0]) return gate();
  window.scrollTo(0,0);
  if(!h[0]) return gate();
  if (h[0] === "myschool") return s ? mySchools() : gate();
  if(h[0]==="role" && roles[h[1]]){
    const key=h[1], r=roles[key];
    if(!canAccess(accessOf(key))) return blockedPage(key);
    if(r.school){
      if(key!=="school" && s && (s.role==="student"||s.role==="parent") && mySchoolIds().length) return mySchools();
      return picker(key);
    }
    return staff(key);
  }
  if(h[0]==="pick"){
    const st = sess(), pid = h[1];
    if(st && (st.role==="student"||st.role==="parent") && schools.some(x=>String(x.id)===String(pid))){
      const cur = mySchoolIds();
      if(cur.indexOf(String(pid))<0) st.schools = cur.concat([String(pid)]);
      saveSess(st);
      location.hash = "#/school/"+pid+"/"+st.role; return;
    }
    location.hash = "#/school/"+pid+"/info"; return;
  }
  if(h[0]==="school") return school(h[1], h[2]||"school");
  const page = {
    pay:()=>pay(), pr:()=>pr(), admins:()=>admins(), teachers:()=>teachers(),
    complaint:()=>complaintPage(h[1]), track:()=>trackPage(), calendar:()=>calendarPage(),
    news:()=>newsPage(), library:()=>libraryPage(), notes:()=>notesPage(), exams:()=>examsPage(), faq:()=>faqPage(),
    gov:()=>govPage(), links:()=>linksPage(h[1]), free:()=>freePage(),
    directory:()=>directoryPage(), director:()=>directorPage()
  }[h[0]];
  if(page){
    if(!canAccess(accessOf(h[0]))) return blockedPage(h[0]);
    return page();
  }
  gate();
}
document.getElementById("wa").href=S.whatsapp; document.getElementById("ph").textContent=S.phone;
document.getElementById("own").textContent=S.owner; document.getElementById("nm").textContent=S.name;
document.title=S.name;
/* استرجاع صامت: الجهاز اللي سجل قبل كده بيدخل على طول، ومفيش طلب تسجيل تاني */
(function restoreSession(){
  if(sess()) return;
  const p = loadProfile();
  if(!p || !p.role) return;
  if(p.role==="staff" && !(p.staff && p.staff.verified===true && p.staff.token)){
    /* الاسم والصفة محفوظين، لكن صلاحيات الموظف محتاجة توكن ساري من السيرفر */
    try{ localStorage.setItem(SKEY, JSON.stringify(Object.assign({}, p, {staff:{verified:false, pending:true, at:(p.staff&&p.staff.at)||""}}))); }catch(e){}
    return;
  }
  try{
    localStorage.setItem(SKEY, JSON.stringify(p));
    localStorage.setItem("visitor", JSON.stringify({name:p.name||"",phone:p.phone||"",email:p.email||""}));
  }catch(e){}
})();
window.onhashchange=route; route(); loadTicker();
const _S = sess();
if(_S){ const b=document.getElementById("who"); if(b){ b.innerHTML = `<span>${esc(_S.name||"")} · ${ROLE_AR[_S.role]||""}</span> <a href="#" id="lo">خروج</a>`; document.getElementById("lo").onclick=e=>{e.preventDefault(); clearSess(); location.hash="#/"; b.innerHTML=""; route();}; } }
})();
