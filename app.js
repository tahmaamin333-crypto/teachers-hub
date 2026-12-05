(async function(){
const S = window.SITE, app = document.getElementById("app");
const schools = await (await fetch("schools.json?v=1")).json();
const F = k => S.forms[k];
const btn = (k, label, cls="") => F(k)
  ? `<a class="btn ${cls}" href="${F(k)}" target="_blank" rel="noopener">${label}</a>`
  : `<span class="btn off">${label} (قيد الإعداد)</span>`;
const DEPTS = {finance:"التوجيه المالي", follow:"المتابعة", plan:"التخطيط", hr:"شؤون العاملين", pr:"العلاقات العامة", pay:"الحسابات والصرف"};
const ROLE_OPTS = ["موظف بالإدارة","معلم","مرشد مالي","مشرف متابعة","موظف تخطيط","موظف شؤون عاملين","مسؤول علاقات عامة","مدير مدرسة","ولي أمر","طالب","أخرى"];
const roles = {
  student:{ic:"🎓",n:"طالب",d:"ملفات ومذكرات مدرستك",school:true},
  parent:{ic:"👪",n:"ولي أمر",d:"مدرسة ابنك + إرسال رسالة أو شكوى",school:true},
  school:{ic:"🏫",n:"مدرسة / معلم",d:"أدوات المعلم والمدرسة ورفع الملفات",school:true},
  finance:{ic:"💼",n:"التوجيه المالي",d:"زيارات التوجيه المالي والحسابات",dept:true},
  follow:{ic:"📋",n:"المتابعة",d:"تسجيل زيارات المتابعة للمدارس",dept:true},
  plan:{ic:"🗂️",n:"التخطيط",d:"أنشطة وأسئلة قسم التخطيط",dept:true},
  hr:{ic:"🧾",n:"شؤون العاملين",d:"طلبات بيانات من المدارس",dept:true}
};
const depts = ["مدير الإدارة","التوجيه المالي","المتابعة","التخطيط","الحسابات والمدفوعات","أخرى"];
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
  const b = document.getElementById("bpost"); if(b) b.onclick = ()=>sendPost(dept);
  if(photo){ const bp = document.getElementById("bphoto"); if(bp) bp.onclick = sendPhoto; }
}
const SERVICES = [
  {n:"طالب",d:"مدرستك وبيانات التواصل",h:"#/role/student",ic:"🎓",pub:1,kw:"طالب طلاب مدرسة"},
  {n:"ولي أمر",d:"مدرسة ابنك + شكوى أو رسالة",h:"#/role/parent",ic:"👪",pub:1,kw:"ولي امر اولياء شكوى رسالة"},
  {n:"مدرسة / معلم",d:"أدوات المعلم والمدرسة ورفع الملفات",h:"#/role/school",ic:"🏫",pub:1,kw:"معلم مدرسة رفع ملفات مذكرة"},
  {n:"دليل المدارس",d:"كل مدارس الإدارة بالمرحلة والنوعية ومدير المدرسة",h:"#/directory",ic:"🏫",pub:1,kw:"دليل مدارس مدرسة مدير تليفون مرحلة نوعية حكومي خاص تجريبي مجتمعي"},
  {n:"الدورات المتاحة",d:"دورات ومواعيد وأماكن",h:"#/courses",ic:"🎫",pub:1,kw:"دورات دورة تدريب حجز مواعيد"},
  {n:"احجز حصتك",d:"طلب حجز في دورة برقم متابعة",h:"#/book",ic:"📝",pub:1,kw:"حجز حصتك طلب دورة"},
  {n:"الدورات الخاصة",d:"اطلب دورة خاصة لمدرستك",h:"#/private",ic:"🏫",pub:1,kw:"دورة خاصة مدارس جهة"},
  {n:"تقديم شكوى",d:"شكوى برقم متابعة",h:"#/complaint",ic:"✉️",pub:1,kw:"شكوى شكاوى رسالة"},
  {n:"متابعة شكوى",d:"اعرف حالة شكواك برقمها",h:"#/track",ic:"🔎",pub:1,kw:"متابعة حالة شكوى رقم"},
  {n:"التقويم",d:"امتحانات وإجازات وتقديم رياض الأطفال",h:"#/calendar",ic:"📅",pub:1,kw:"تقويم امتحانات اجازات رياض اطفال تقديم مواعيد"},
  {n:"الأخبار",d:"أخبار وفعاليات الإدارة بالصور",h:"#/news",ic:"📰",pub:1,kw:"اخبار فعاليات صور"},
  {n:"النماذج والتعاميم",d:"نماذج جاهزة للطباعة",h:"#/library",ic:"🗃️",pub:1,kw:"نماذج تعاميم طباعة اجازة"},
  {n:"المذكرات والملخصات",d:"مذكرات ومراجعات لكل صف وترم",h:"#/notes",ic:"📚",pub:1,kw:"مذكرات ملخصات مراجعات كتب pdf وورد صف ترم ابتدائي اعدادي ثانوي"},
  {n:"دليل الإجراءات والأسئلة الشائعة",d:"الأوراق المطلوبة والخطوات",h:"#/faq",ic:"❓",pub:1,kw:"اسئلة شائعة اوراق مطلوبة نقل اجراءات دليل"},
  {n:"روابط خدمات الوزارة",d:"روابط رسمية لخدمات الوزارة",h:"#/gov",ic:"🔗",pub:1,kw:"وزارة نتيجة خدمات روابط رسمية"},
  {n:"روابط تعلم مجانية",d:"يوتيوب ومنصات لكل صف ومادة",h:"#/links",ic:"🎬",pub:1,kw:"روابط تعلم يوتيوب فيسبوك منصات مجانية شرح مذكرات مراجعة صف مادة دروس"},
  {n:"التوجيه المالي",d:"زيارات التوجيه المالي والحسابات",h:"#/role/finance",ic:"💼",kw:"توجيه مالي"},
  {n:"المتابعة",d:"تسجيل زيارات المتابعة للمدارس",h:"#/role/follow",ic:"📋",kw:"متابعة زيارات"},
  {n:"التخطيط",d:"أنشطة وأسئلة قسم التخطيط",h:"#/role/plan",ic:"🗂️",kw:"تخطيط"},
  {n:"شؤون العاملين",d:"طلبات بيانات من المدارس",h:"#/role/hr",ic:"🧾",kw:"شؤون عاملين بيانات"},
  {n:"العلاقات العامة",d:"نشر الأخبار والصور (للمصرح لهم)",h:"#/pr",ic:"📢",kw:"علاقات عامة اعلانات"},
  {n:"الصرف والحوافز",d:"مواعيد الصرف وأسئلة العاملين",h:"#/pay",ic:"💳",kw:"صرف حوافز مرتبات"},
  {n:"تنسيق الإداريين",d:"أعداد الفصول والعجز والزيادة بالمدارس",h:"#/admins",ic:"🏗️",kw:"تنسيق اداريين فصول عجز زيادة"},
  {n:"تنسيق المعلمين",d:"تحديث بياناتك بمراجعة المدير",h:"#/teachers",ic:"👨‍🏫",kw:"تنسيق معلمين نقل"},
  {n:"حجوزات الدورات",d:"مراجعة طلبات الحجز (للمصرح لهم)",h:"#/bookings",ic:"📋",kw:"حجوزات دورات طلبات"},
  {n:"لوحة مدير الإدارة",d:"أرقام إجمالية والطلبات المتأخرة (للمدير فقط)",h:"#/director",ic:"📊",kw:"مدير لوحة احصائيات"}
];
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
  app.innerHTML = `<div class="cover"><div class="wrap">
  <div class="cv-logo"><span class="cv-star">✳</span><span>العياط<br>التعليمية</span></div>
  <h1 class="cv-title">إدارة العياط التعليمية</h1>
  <p class="cv-sub">اختر الخدمة اللي محتاجها</p>
  <div class="cv-grid">
   <a class="cv-btn" href="#/faq">عن الإدارة</a>
   <a class="cv-btn" href="#/courses">الدورات المتاحة</a>
   <a class="cv-btn" href="#/private">الدورات الخاصة</a>
   <a class="cv-btn" href="#/directory">دليل المدارس</a>
   <a class="cv-btn" href="#/notes">المذكرات والملخصات</a>
   <a class="cv-btn" href="#/book">احجز حصتك</a>
   <a class="cv-btn" href="${esc(S.whatsapp||'')}" target="_blank" rel="noopener">بيانات التواصل</a>
  </div>
  <input id="gs" class="gsearch" type="search" placeholder="🔎 ابحث عن مدرسة أو خدمة (مثال: شكوى، نقل، اسم مدرسة)">
  </div></div>
  <div class="wrap"><div id="gres"></div><div id="ghome">
  <div class="grid qstrip">
   <a class="tile" href="#/complaint"><div class="ic">✉️</div><b>قدّم شكوى</b><small>برقم متابعة</small></a>
   <a class="tile" href="#/courses"><div class="ic">🎫</div><b>الدورات المتاحة</b><small>واحجز مكانك</small></a>
   <a class="tile" href="#/notes"><div class="ic">📚</div><b>المذكرات</b><small>مراجعات لكل صف</small></a>
   <a class="tile" href="#/news"><div class="ic">📰</div><b>أخبار التعليم</b><small>آخر الأخبار</small></a>
  </div>
  <h2>الخدمات العامة</h2><div class="grid">${SERVICES.filter(s=>s.pub).map(tile).join("")}</div>
  <h2>أقسام الإدارة والعاملين</h2><p class="muted">للعاملين بالإدارة والمدارس فقط. بعض الأقسام تطلب صلاحية من مدير الإدارة.</p>
  <div class="grid">${SERVICES.filter(s=>!s.pub).map(tile).join("")}</div></div>
  <div class="note">الموقع العام يعرض معلومات غير حساسة فقط. لا تُرسل صور بطاقات الرقم القومي أو بيانات طلاب عبر الموقع. <a href="privacy.html">سياسة الخصوصية</a></div></div>`;
  const gs=document.getElementById("gs");
  gs.oninput=()=>{
    const q=nrm(gs.value.trim()), r=document.getElementById("gres"), h=document.getElementById("ghome");
    if(!q){ r.innerHTML=""; h.style.display=""; return; }
    h.style.display="none";
    const sv=SERVICES.filter(s=>nrm(s.n+" "+s.d+" "+s.kw).includes(q));
    const qq=sq(gs.value);
    const sc=schools.filter(s=>{const h=nrm(s.name+" "+s.village);return h.includes(q)||sq(h).includes(qq);}).slice(0,30);
    r.innerHTML=(sv.length?`<h2>خدمات</h2><div class="grid">${sv.map(tile).join("")}</div>`:"")+
      (sc.length?`<h2>مدارس</h2>${sc.map(s=>`<a class="sc" href="#/school/${s.id}/info"><span><b>${esc(s.name)}</b> <span class="tag">${esc(s.stage)}</span> <small>${esc(s.village)}</small></span><span>صفحة المدرسة ←</span></a>`).join("")}`:"")+
      ((sv.length||sc.length)?"":"<p>لا توجد نتائج. جرب كلمة أخرى.</p>");
  };
}
function picker(role){
  const r = roles[role];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p><h2>اختر مدرستك</h2>
  <div class="bar"><input id="q" placeholder="ابحث باسم المدرسة أو القرية"><select id="st"><option value="">كل المراحل</option>${[...new Set(schools.map(s=>s.stage))].map(x=>`<option>${x}</option>`).join("")}</select></div>
  <div class="box"><b>أو اختر من القائمة:</b> <select id="dd"><option value="">-- اختر المدرسة --</option>${schools.map(s=>`<option value="${s.id}">${s.name}</option>`).join("")}</select></div><div id="list"></div></div>`;
  document.getElementById("dd").onchange=e=>{if(e.target.value)location.hash="#/school/"+e.target.value+"/"+role};
  let showAll=false;
  const draw = ()=>{
    const q=document.getElementById("q").value.trim(), st=document.getElementById("st").value;
    const nq=nrm(q), sqq=sq(q);
    const l=schools.filter(s=>(!st||s.stage===st)&&(!q||nrm(s.name+" "+s.village).includes(nq)||sq(s.name+" "+s.village).includes(sqq)));
    const lim = showAll?l.length:15;
    document.getElementById("list").innerHTML = (l.length?l.slice(0,lim).map(s=>`<a class="sc" href="#/school/${s.id}/${role}"><span><b>${s.name}</b> <span class="tag">${s.stage}</span> <small>${s.village}</small></span><span>دخول ←</span></a>`).join("")+(l.length>lim?`<button class="btn" type="button" id="more">عرض كل النتائج (${l.length})</button>`:""):"<p>لا توجد نتائج. جرّب جزء من اسم المدرسة أو القرية.</p>");
    const mb=document.getElementById("more"); if(mb) mb.onclick=()=>{showAll=true;draw();};
  };
  document.getElementById("q").oninput=draw; document.getElementById("st").onchange=draw; draw();
}
const DEPT_INFO = {
  finance:{ic:"💼",about:"قسم التوجيه المالي بيتابع الحسابات والعهد والمستندات المالية في المدارس، وبيراجع الملاحظات المالية لكل زيارة.",
    steps:["سجّل الزيارة من نموذج «تسجيل زيارة توجيه مالي» قبل الزيارة أو في نفس اليوم.","جهّز المستندات: دفتر الحسابات، إيصالات الصرف، وحصر العهد.","اكتب ملاحظاتك والتوصيات في خانة الملاحظات بالنموذج.","تابع رد القسم على ملاحظاتك بعد المراجعة."],
    faq:[["إمتى أعرف نتيجة الزيارة؟","بعد ما القسم يراجع الزيارة، والرد بيوصل على بياناتك المسجلة."],["هل أرفع صور مستندات على الموقع؟","لأ. ممنوع رفع صور بطاقات أو مستندات حساسة. المستندات الأصلية بتتسلم للقسم مباشرة."]]},
  follow:{ic:"📋",about:"قسم المتابعة بيتابع زيارات المدارس والانضباط وخطة العمل، وبيسجل الملاحظات والتوصيات لكل زيارة.",
    steps:["سجّل الزيارة من نموذج «تسجيل زيارة متابعة لمدرسة».","اكتب نوع الزيارة والملاحظات والتوصيات.","حدد الإجراء المطلوب من المدرسة والمسؤول عنه.","تابع تنفيذ التوصيات في الزيارة اللي بعدها."],
    faq:[["هل أسجل الزيارة في نفس اليوم؟","الأفضل نفس اليوم عشان الملاحظات تتحفظ أول بأول ومتنسيش."],["هل تظهر ملاحظات الزيارة على الموقع؟","لأ. ملاحظات الزيارات بتتحفظ في ملفات القسم الخاصة، والموقع بيعرض نماذج التسجيل بس."]]},
  plan:{ic:"🗂️",about:"قسم التخطيط بيجمع أنشطة الإدارة وتقاريرها ويجهّز خطة العمل والفعاليات.",
    steps:["اكتب النشاط أو التقرير من نموذج القسم.","حدد الفترة الزمنية والجهة المنفذة.","اكتب وصف مختصر للنتيجة أو المستهدف.","تابع اعتماد القسم للنشاط."],
    faq:[["هل الأنشطة بتظهر في أخبار الموقع؟","الأنشطة المعتمدة بس اللي بتظهر في قسم الأخبار، وبعد مراجعة العلاقات العامة."]]},
  hr:{ic:"🧾",about:"قسم شؤون العاملين بيستقبل طلبات البيانات والملفات الوظيفية من المدارس والإدارات.",
    steps:["اختر المدارس المطلوبة من نموذج طلب البيانات.","حدد نوع البيانات المطلوبة بدقة.","ابعث الطلب وانتظر تأكيد الاستلام.","تابع الرد من القسم على نفس بياناتك."],
    faq:[["إمتى يترد على طلب البيانات؟","حسب نوع الطلب؛ لو مستعجل اكتب ده في خانة الملاحظات."],["هل بيانات العاملين بتظهر على الموقع؟","لأ. بيانات العاملين والملفات الوظيفية بتتحفظ في ملفات الإدارة الخاصة فقط."]]}
};
const DEPT_KB = {
  finance:[["سلفة","طلب السلفة بيتم من المدرسة وتُعتمد من الإدارة، والحدود والشروط بتُعلن من التوجيه المالي."],["عهدة","العهد بتُحصر قبل نهاية العام، وأي عهدة غير مستخدمة بترجع للقسم."],["صرف","أي صرف لازم يكون معاه مستند معتمد ومُوقّع قبل التسجيل في الدفتر."]],
  follow:[["زيارة مفاجئة","بتتسجل زي أي زيارة، وبتتكتب ملاحظاتها في نفس اليوم."],["توصية","كل توصية لازم يكون لها مسؤول وميعاد تنفيذ واضح."],["غياب","متابعة الغياب بتتسجل في تقرير المدرسة، والموقع مش بيعرض بيانات طلاب."]],
  hr:[["إجازة","طلب الإجازة بيتم على النموذج المعتمد من المدرسة ويُعتمد من الإدارة."],["بيان حالة","بيان الحالة بيتطلب من شؤون العاملين، والبيانات الشخصية مش بتُنشر على الموقع."],["نقل","طلب النقل بيتم في المواعيد اللي بتعلنها الإدارة."]],
  plan:[["نشاط","النشاط بيتسجل بالتاريخ والجهة المنفذة والنتيجة."],["تقرير","التقارير الشهرية بتتجمع من الأقسام قبل نهاية الشهر."]]
};
function deptPage(role){
  const r = roles[role], dept = DEPTS[role], info = DEPT_INFO[role] || {};
  const items = {
    follow:[["visit_log","تسجيل زيارة متابعة لمدرسة"],["activity","كتابة نشاط للمتابعة"],["question","سؤال لقسم المتابعة"]],
    finance:[["finance_visit","تسجيل زيارة توجيه مالي"],["activity","كتابة نشاط للتوجيه المالي"],["question","سؤال للتوجيه المالي"]],
    plan:[["activity","كتابة نشاط للتخطيط"],["question","سؤال لقسم التخطيط"]],
    hr:[["data_request","إرسال طلب بيانات لمدارس (اختيار المدارس من قائمة)"],["question","سؤال لشؤون العاملين"],["activity","كتابة نشاط لشؤون العاملين"]]
  }[role] || [];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p>
  <h2>${info.ic||r.ic} قسم ${r.n}</h2>
  <p class="muted">${esc(info.about||r.d)}</p>
  ${dept?announceBox(dept,false):""}
  <div class="grid" style="margin-top:14px">
    <div class="box"><b>📝 خطوات الإجراء</b><ol class="steps">${(info.steps||[]).map(s=>`<li>${esc(s)}</li>`).join("")}</ol></div>
    <div class="box"><b>🔗 نماذج القسم</b>${items.map(i=>`<p>${btn(i[0],i[1])}</p>`).join("")||"<p class='muted'>النماذج تُضاف بعد اعتمادها.</p>"}</div>
  </div>
  ${(info.faq&&info.faq.length)?`<div class="box"><b>❓ أسئلة شائعة عن القسم</b>${info.faq.map(q=>`<details class="fq"><summary>${esc(q[0])}</summary><p>${esc(q[1])}</p></details>`).join("")}</div>`:""}
  ${(DEPT_KB[role]&&DEPT_KB[role].length)?`<div class="box"><b>🔎 قاعدة معرفة سريعة</b>
   <p class="muted">اكتب كلمة زي «سلفة» أو «إجازة» وتشوف الإرشاد المختصر. (إرشادات عامة — القرارات الرسمية بتُعلن من القسم.)</p>
   <input id="kbq" class="nwsearch" placeholder="اكتب كلمة: سلفة، عهدة، إجازة..." autocomplete="off">
   <div id="kbl">${DEPT_KB[role].map(k=>`<details class="fq"><summary><b>${esc(k[0])}</b></summary><p>${esc(k[1])}</p></details>`).join("")}</div></div>`:""}
  <div class="grid">
    <a class="tile" href="#/calendar"><div class="ic">📅</div><b>التقويم</b><small>مواعيد الامتحانات والإجازات</small></a>
    <a class="tile" href="#/news"><div class="ic">📰</div><b>أخبار التعليم</b><small>آخر أخبار الإدارة والصحافة</small></a>
    <a class="tile" href="#/faq"><div class="ic">❓</div><b>دليل الإجراءات</b><small>الأوراق المطلوبة والخطوات</small></a>
  </div>
  <div class="note">النماذج هنا مخصصة للعاملين المصرح لهم، والإجابات تُحفظ في جدول خاص بالقسم ولا تُنشر على الموقع.</div></div>`;
  if(dept) wireAnnounce(dept,false);
  const kbq=document.getElementById("kbq");
  if(kbq){ kbq.oninput=()=>{ const q=nrm(kbq.value.trim()); document.querySelectorAll("#kbl details").forEach(d=>{ d.style.display=(!q||nrm(d.innerText).includes(q))?"":"none"; }); }; }
}
function staff(role){ return deptPage(role); }
function pr(){
  const fb = (S.facebook||[]).filter(x=>x.url);
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / العلاقات العامة</p><h2>📢 قسم العلاقات العامة</h2>
  <p class="muted">أخبار وفعاليات إدارة العياط التعليمية. تُنشر الصور والأخبار بعد اعتماد مسؤول العلاقات العامة.</p>
  ${announceBox(DEPTS.pr, true)}
  <div class="grid">
   <div class="box"><b>📝 إزاي تبعت خبر أو فعالية؟</b><ol class="steps"><li>اكتب الخبر في نموذج «كتابة نشاط» واختار القسم.</li><li>اكتب التاريخ والمكان والجهة المنفذة.</li><li>بلّغ عن الصور منفصلة (الموقع مش بيستقبل صور على السيرفر).</li><li>بعد الاعتماد الخبر بيظهر في قسم الأخبار.</li></ol></div>
   <div class="box"><b>✅ قواعد النشر</b><p>ممنوع نشر صور طلاب أو أسماء أو أرقام تليفونات أو بيانات شخصية.</p><p>ممنوع أي خبر غير معتمد أو منسوب لجهة رسمية بدون مصدر.</p><p class="muted">الأخبار المنشورة من الصحافة بتظهر في قسم الأخبار مع اسم المصدر ورابط الأصل.</p></div>
  </div>
  <div class="box"><b>🔗 تابعونا على فيسبوك</b>${fb.length?fb.map(x=>`<p><a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.n||x.url)}</a></p>`).join(""):"<p class='muted'>روابط صفحات الإدارة على فيسبوك تُضاف قريبا.</p>"}</div></div>`;
  wireAnnounce(DEPTS.pr, true);
}
async function admins(){
  let rows = [];
  try{ rows = await (await fetch("coordination.json?v="+Date.now())).json(); }catch(e){}
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / تنسيق الإداريين</p><h2>🏗️ تنسيق الإداريين</h2>
  <div class="note">بيانات مجمعة لكل مدرسة من برنامج تنسيق الإداريين. البيانات الشخصية والتفاصيل لا تُنشر هنا وتبقى في ملفات الإدارة الخاصة.</div>
  ${coordForm("إداري")}
  ${rows.length?`<div class="box"><table class="tbl"><thead><tr><th>المدرسة</th><th>عدد الفصول</th><th>العجز</th><th>الزيادة</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.school)}</td><td>${r.classes??""}</td><td${Number(r.shortage)>0?' style="color:#b3261e;font-weight:700"':""}>${r.shortage??""}</td><td${Number(r.surplus)>0?' style="color:#136c34;font-weight:700"':""}>${r.surplus??""}</td></tr>`).join("")}</tbody></table></div>
  <div class="box"><b>قائمة المدارس</b><p class="muted">${rows.map(r=>esc(r.school)).join(" · ")}</p></div>`
  :`<div class="box"><b>البيانات</b><p class="muted">ستُعرض هنا أعداد الفصول والعجز والزيادة لكل مدرسة فور اعتماد البيانات من برنامج تنسيق الإداريين.</p></div>`}
  </div>`;
  wireCoord("إداري"); wireCoordSearch();
}
function teachers(){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / تنسيق المعلمين</p><h2>👨‍🏫 تنسيق المعلمين</h2>
  <p class="muted">هنا تطلب تصحيح مدرستك أو بياناتك المسجلة. كل طلب يُحفظ ويراجعه مدير الإدارة قبل اعتماده.</p>
  <div class="grid">
   <div class="box"><b>📝 خطوات الطلب</b><ol class="steps"><li>اختار نوع الطلب (تصحيح مدرسة / بيانات).</li><li>اكتب اسمك والمدرسة الحالية والمدرسة المطلوبة.</li><li>اكتب سبب التعديل باختصار.</li><li>ابعث الطلب وتابع اعتماده من مدير الإدارة.</li></ol></div>
   <div class="box"><b>🔒 الخصوصية</b><p>بيانات المعلمين (الاسم، الهاتف، المدرسة) بتتحفظ في ملفات الإدارة الخاصة وما بتُنشرش على الموقع.</p><p class="muted">جداول التنسيق العامة تُنشر بعد اعتماد البيانات، وبدون بيانات شخصية.</p></div>
  </div>
  ${coordForm("معلم")}
  <div class="box"><b>❓ أسئلة شائعة</b>
   <details class="fq"><summary>هل تعديل البيانات بيتم فورًا؟</summary><p>لأ. الطلب بيراجعه مدير الإدارة الأول، وبعد الاعتماد بيتحدث السجل.</p></details>
   <details class="fq"><summary>هل أقدر أطلب نقل مدرسة من هنا؟</summary><p>طلبات النقل بتتم في مواعيدها الرسمية. استخدم النموذج للتصحيح، وللنقل تابع إعلان المواعيد.</p></details>
  </div></div>`;
  wireCoord("معلم"); wireCoordSearch();
}
function schoolInfo(s){
  const rows=[["العنوان",s.address],["مدير المدرسة",s.principal],["هاتف المدرسة",s.phone],["القرية / المنطقة",s.village],["المرحلة",s.stage]];
  const q=encodeURIComponent(s.name+" "+(s.village||"")+" العياط الجيزة");
  return `<div class="box"><b>🏫 بيانات المدرسة</b><table class="tbl"><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]?esc(r[1]):"<span class='muted'>تُضاف قريبا</span>"}</td></tr>`).join("")}</tbody></table>
   <p><a class="btn" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">🗺️ افتح موقع المدرسة على الخريطة</a></p>
   <p class="muted">الرابط بيفتح بحث بالخريطة باسم المدرسة والقرية، مش عنوان موثّق.</p></div>`;
}
function publicSchool(s, role){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / <a href="#/role/${role==="student"?"student":"parent"}">اختيار المدرسة</a> / ${esc(s.name)}</p>
  <h2>${esc(s.name)}</h2>${schoolInfo(s)}
  <div class="grid">
   ${role==="parent"?`<a class="tile" href="#/complaint/${s.id}"><div class="ic">✉️</div><b>رسالة أو شكوى</b><small>تحصل على رقم متابعة</small></a>`:""}
   <a class="tile" href="#/track"><div class="ic">🔎</div><b>متابعة شكوى</b><small>برقم المتابعة</small></a>
   <a class="tile" href="#/calendar"><div class="ic">📅</div><b>التقويم</b><small>امتحانات وإجازات</small></a>
   <a class="tile" href="#/faq"><div class="ic">❓</div><b>أسئلة شائعة</b><small>الأوراق والإجراءات</small></a>
   <a class="tile" href="#/links/${s.id}"><div class="ic">🎬</div><b>روابط تعلم مجانية</b><small>لكل صف ومادة</small></a>
   <a class="tile" href="#/gov"><div class="ic">🔗</div><b>خدمات الوزارة</b><small>روابط رسمية</small></a>
   <a class="tile" href="#/notes"><div class="ic">📚</div><b>المذكرات والملخصات</b><small>مراجعات لكل صف وترم</small></a>
   <a class="tile" href="#/courses"><div class="ic">🎫</div><b>الدورات المتاحة</b><small>تدريبات ومواعيدها</small></a>
  </div><div class="note">نتائج الطلاب وغيابهم تُعرض فقط في مواقع الوزارة الرسمية، ولا يعرضها هذا الموقع.</div></div>`;
}
function school(id, role){
  const s = schools.find(x=>x.id==id); if(!s) return gate();
  if(role!=="school"){
    if(role==="info"||role==="student"||role==="parent") return publicSchool(s, role==="info"?"student":role);
    return publicSchool(s,"student");
  }
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / <a href="#/role/${role}">اختيار المدرسة</a> / ${s.name}</p>
  <h2>${s.name}</h2><span class="tag">أدوات المدرسة والمعلمين</span> ${schoolInfo(s)}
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
      + (bad?`<p class="muted"><small>اتشال ${bad} رابط لأنهم مش شغالين دلوقتي، وبنفحصهم كل يوم.</small></p>`:"")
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
   <button class="btn" type="button" id="cgo">إرسال</button><div id="cst" class="muted"></div></div>`);
  wireSchSearch("csq","csqres",(s)=>{ const cs=document.getElementById("cs"); if(cs) cs.value = s.name; const r=document.getElementById("csqres"); if(r) r.innerHTML=""; });
  const sh=n=>["s1","s2","s3"].forEach((x,i)=>document.getElementById(x).style.display=(i+1===n?"":"none"));
  document.getElementById("n1").onclick=()=>{ if(!document.getElementById("cs").value){document.getElementById("cs").focus();return;} sh(2); };
  document.getElementById("n2").onclick=()=>{ const t=document.getElementById("ct").value.trim(); if(t.length<5){document.getElementById("ct").focus();return;} document.getElementById("cs3").textContent="المدرسة: "+document.getElementById("cs").value+" · القسم: "+document.getElementById("cd").value; sh(3); };
  document.getElementById("cgo").onclick=async()=>{
    const st=document.getElementById("cst"), b=document.getElementById("cgo"); b.disabled=true; st.textContent="جاري الإرسال...";
    try{
      const resp=await fetch(S.visitorsEndpoint,{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"complaint",name:v.name||"",phone:v.phone||"",email:v.email||"",school:document.getElementById("cs").value,dept:document.getElementById("cd").value,text:document.getElementById("ct").value})});
      const t=(await resp.text()).trim();
      if(t.startsWith("ok:")){ const ref=t.slice(3); document.getElementById("s3").innerHTML=`<b>✅ تم استلام شكواك</b><p>رقم المتابعة: <span class="ref">${esc(ref)}</span></p><p class="muted">احتفظ بالرقم. ادخل صفحة «متابعة شكوى» لمعرفة حالتها. لا تظهر بياناتك الشخصية هناك.</p><a class="btn" href="#/track">متابعة الشكوى</a>`; }
      else if(t==="denied"){ st.textContent="⛔ سجل خروجك ثم سجل دخولك من جديد وحاول مرة أخرى."; b.disabled=false; }
      else { st.textContent="⛔ تعذر الإرسال. حاول مرة أخرى، أو راسلنا على واتساب 01111201009."; b.disabled=false; }
    }catch(e){ st.textContent="⛔ تعذر الإرسال. تأكد من الاتصال وحاول مرة أخرى."; b.disabled=false; }
  };
}
function trackPage(){
  pageShell("🔎 متابعة شكوى","متابعة شكوى",`<div class="note">الرقم بيوصلك بعد إرسال الشكوى، وبيبدأ بحرف C. لو ضاع الرقم راسلنا على واتساب 01111201009.</div>
  <div class="box"><b>📝 إزاي بتتابع؟</b><ol class="steps"><li>هتلاقي رقم المتابعة ظهر لك بعد إرسال الشكوى (شكل الرقم: C-1A2B3C).</li><li>اكتبه هنا واضغط «عرض الحالة».</li><li>بتشوف الحالة فقط: تم الاستلام / قيد المراجعة / تم الرد.</li></ol><p class="muted">الصفحة بتعرض الحالة بس، ومفيش أي بيانات شخصية.</p></div>
  <div class="box"><p>اكتب رقم المتابعة (مثال: C-1A2B3C). يظهر الرقم وحالته فقط.</p><input id="tr" placeholder="رقم المتابعة" maxlength="10" dir="ltr"><button class="btn" type="button" id="tg">عرض الحالة</button><div id="tres"></div></div>`);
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
/* ===== الدورات والحجز ===== */
function CEP(){ return S.coursesEndpoint||""; }
async function coursesList(){
  if(CEP()){
    const r = await jsonp(CEP()+"?action=courses&_="+Date.now(),"cv");
    if(r && Array.isArray(r.items)) return r.items;
  }
  try{
    const r = await fetch("courses.json?v="+Math.floor(Date.now()/600000),{cache:"default"});
    const d = await r.json();
    const arr = Array.isArray(d) ? d : (d.items||[]);
    return arr.filter(c=>c && c.title);
  }catch(e){ return []; }
}
function cStatus(c){ const t=Number(c.seats||0), k=Number(c.taken||0); if(String(c.status||"").indexOf("مكتمل")>=0) return "مكتمل"; return (t>0 && k>=t) ? "مكتمل" : "متاح"; }
function courseCard(c){
  const st=cStatus(c), left=Math.max(0,Number(c.seats||0)-Number(c.taken||0));
  return `<div class="box ccard">
   <div class="cchead"><b>${esc(c.title)}</b><span class="tag ${st==="متاح"?"ok":"offt"}">${st}</span></div>
   <p class="muted">${esc(c.subject||"")}${c.stage?" · "+esc(c.stage):""}</p>
   ${c.trainer?`<p>👨‍🏫 ${esc(c.trainer)}</p>`:""}
   ${(c.date||c.time)?`<p>📅 ${esc(c.date||"")} ${esc(c.time||"")}</p>`:""}
   ${c.place?`<p>📍 ${esc(c.place)}</p>`:""}
   <p>${st==="متاح"?`المقاعد المتاحة: <b>${left}</b>${c.seats?" من "+esc(c.seats):""}`:"لا توجد مقاعد متاحة"}</p>
   ${st==="متاح"?`<a class="btn" href="#/book/${encodeURIComponent(c.id||"")}">احجز في الدورة</a>`:""}
  </div>`;
}
let DIR=null;
async function dirList(){
  if(DIR) return DIR;
  try{ const r=await fetch("schools-directory.json?v="+Math.floor(Date.now()/600000)); DIR=await r.json(); }catch(e){ DIR=[]; }
  return DIR;
}
function waLink(p){ const d=String(p||"").replace(/\D/g,""); if(d.length!==11) return ""; return "https://wa.me/2"+d; }
function dirCard(s){
  const ph=String(s.phone||"");
  const ok=ph.length===11 && ["010","011","012","015"].indexOf(ph.slice(0,3))>=0;
  const w=ok?waLink(ph):"";
  return `<div class="box dcard">
   <div class="dhead"><b>${esc(s.name)}</b><span class="tag">${esc(s.stage)}</span></div>
   <p class="muted">${esc(s.type)}</p>
   <p>👤 ${esc(s.principal||"—")}${s.flag==="اسم"?' <span class="tag offt">اسم يحتاج مراجعة</span>':""}</p>
   <p>📞 ${ok?`<a href="tel:${esc(ph)}">${esc(ph)}</a> · <a href="${esc(w)}" target="_blank" rel="noopener">واتساب</a>`:`<span class="tag offt">رقم يحتاج مراجعة</span>`}</p>
  </div>`;
}
async function directoryPage(){
  pageShell("🏫 دليل المدارس","دليل المدارس",`<div class="box">
   <input id="dq" type="search" placeholder="🔎 ابحث باسم المدرسة أو المدير">
   <div class="drow">
    <select id="ds"><option value="">كل المراحل</option><option>ابتدائي</option><option>اعدادي</option><option>ثانوي</option><option>ثانوي فني</option><option>رياض اطفال</option><option>مجتمعي</option></select>
    <select id="dt"><option value="">كل الأنواع</option><option>حكومي</option><option>تجريبي</option><option>خاص</option><option>رسمي</option><option>صناعي</option><option>فني تجاري</option><option>تجاري</option><option>جمعيات</option><option>حكومي لغات</option></select>
   </div>
   <div id="dc" class="muted"></div>
  </div>
  <div id="dr" class="grid dgrid"></div>`);
  const items=await dirList();
  const q=document.getElementById("dq"), st=document.getElementById("ds"), ty=document.getElementById("dt"), out=document.getElementById("dr"), cnt=document.getElementById("dc");
  if(!out) return;
  const norm=t=>String(t||"").replace(/[إأآا]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/\s+/g," ").trim();
  const draw=()=>{
    const k=norm(q.value), sv=st.value, tv=ty.value;
    const hits=items.filter(s=>{
      if(sv && s.stage!==sv) return false;
      if(tv && s.type!==tv) return false;
      if(!k) return true;
      return norm(s.name).indexOf(k)>=0 || norm(s.principal).indexOf(k)>=0;
    });
    cnt.textContent = hits.length+" مدرسة"+(k||sv||tv?" (من "+items.length+")":"");
    out.innerHTML = hits.length ? hits.map(dirCard).join("") : `<div class="box"><b>مفيش مدرسة بالبيانات دي</b><p class="muted">جرّب جزء من الاسم أو غيّر الفلتر.</p></div>`;
  };
  q.oninput=draw; st.onchange=draw; ty.onchange=draw;
  draw();
}
async function coursesPage(){
  pageShell("🎫 الدورات المتاحة","الدورات المتاحة",`<div id="cl" class="muted">جاري تحميل الدورات...</div><div id="cg" class="grid cgrid"></div>
   <div class="note">الحجز طلب بيتراجع من الإدارة، ومفيش أي دفع أونلاين على الموقع.</div>
   <p><a class="btn" href="#/private">عايز دورة خاصة لمدرستك؟</a></p>`);
  const items = await coursesList();
  const l=document.getElementById("cl"), g=document.getElementById("cg");
  if(!l||!g) return;
  if(!items.length){ l.innerHTML=`<div class="box"><b>لا توجد دورات منشورة حالياً</b><p class="muted">هتُنشر الدورات هنا بعد اعتمادها من الإدارة.</p></div>`; return; }
  l.remove();
  g.innerHTML = items.map(courseCard).join("");
  const cl=document.getElementById("cl"); if(cl) cl.remove();
}
async function bookPage(cid){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  const items = await coursesList();
  const sel = decodeURIComponent(cid||"");
  pageShell("📝 احجز حصتك","احجز حصتك",`<div class="note">الحجز طلب بيتراجع من الإدارة، ومفيش أي دفع على الموقع. هتاخد رقم متابعة تعرف بيه حالة الحجز.</div>
  ${items.length?"":`<div class="box"><b>لا توجد دورات منشورة حالياً</b><p class="muted">تابع صفحة «الدورات المتاحة»، أو اطلب دورة خاصة لمدرستك من <a href="#/private">هنا</a>.</p></div>`}
  <div class="box">
   <input id="bn" placeholder="الاسم" value="${esc(v.name||"")}">
   <input id="bp" type="tel" inputmode="tel" placeholder="رقم الهاتف" value="${esc(v.phone||"")}">
   <input id="bs" placeholder="المدرسة / الإدارة">
   <select id="bc"><option value="">-- اختر الدورة --</option>${items.map(c=>`<option value="${esc(c.id||"")}"${sel&&String(c.id)===sel?" selected":""}>${esc(c.title)}</option>`).join("")}</select>
   <textarea id="bm" rows="3" maxlength="500" placeholder="ملاحظات (اختياري)"></textarea>
   <button class="btn" type="button" id="bgo">إرسال طلب الحجز</button>
   <div id="bst" class="muted"></div>
  </div>
  <p><a class="btn" href="#/bstatus">عندي رقم حجز — اعرف حالته</a></p>`);
  const go=document.getElementById("bgo"); if(!go) return;
  go.onclick=async()=>{
    const st=document.getElementById("bst"), n=document.getElementById("bn").value.trim(), p=document.getElementById("bp").value.trim(), c=document.getElementById("bc");
    if(n.length<3){ st.textContent="اكتب الاسم."; document.getElementById("bn").focus(); return; }
    if(!/^[0-9+ ]{10,15}$/.test(p)){ st.textContent="اكتب رقم هاتف صحيح."; document.getElementById("bp").focus(); return; }
    if(items.length && !c.value){ st.textContent="اختر الدورة."; c.focus(); return; }
    go.disabled=true; st.textContent="جاري الإرسال...";
    try{
      const resp=await fetch(CEP(),{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"book",name:n,phone:"'"+p,email:v.email||"",school:document.getElementById("bs").value.trim(),course:c.value,courseTitle:(c.options[c.selectedIndex]||{}).text||"",notes:document.getElementById("bm").value.trim()})});
      const t=(await resp.text()).trim();
      if(t.indexOf("ok:")===0){ const ref=t.slice(3);
        document.getElementById("bst").innerHTML=`<div class="box okbox"><b>✅ تم استلام طلب الحجز</b><p>رقم المتابعة: <span class="ref">${esc(ref)}</span></p><p class="muted">الإدارة هتراجع الطلب وتأكده. احتفظ بالرقم.</p><a class="btn" href="#/bstatus">متابعة الحجز</a></div>`;
        go.style.display="none";
      } else { st.textContent="⛔ تعذر الإرسال. حاول تاني أو راسلنا على واتساب 01111201009."; go.disabled=false; }
    }catch(e){ st.textContent="⛔ تعذر الإرسال. اتأكد من الاتصال وحاول تاني."; go.disabled=false; }
  };
}
async function privatePage(){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  pageShell("🏫 الدورات الخاصة","الدورات الخاصة",`<div class="note">اطلب دورة خاصة لمدرستك أو جهتك، والإدارة هترد عليك. مفيش أي دفع على الموقع.</div>
  <div class="box">
   <input id="po" placeholder="المدرسة / الجهة">
   <input id="pn" type="number" min="1" max="500" placeholder="عدد المشاركين">
   <input id="pt" placeholder="موضوع الدورة">
   <input id="pp" placeholder="الوقت المقترح (مثال: الأسبوع الأول من مارس)">
   <input id="pc" placeholder="اسم المسؤول للتواصل" value="${esc(v.name||"")}">
   <input id="ph" type="tel" inputmode="tel" placeholder="رقم الهاتف" value="${esc(v.phone||"")}">
   <button class="btn" type="button" id="pgo">إرسال طلب الدورة</button>
   <div id="pst" class="muted"></div>
  </div>`);
  const go=document.getElementById("pgo"); if(!go) return;
  go.onclick=async()=>{
    const st=document.getElementById("pst"), org=document.getElementById("po").value.trim(), cnt=document.getElementById("pn").value.trim(), topic=document.getElementById("pt").value.trim(), when=document.getElementById("pp").value.trim(), nm=document.getElementById("pc").value.trim(), ph=document.getElementById("ph").value.trim();
    if(org.length<2){ st.textContent="اكتب اسم المدرسة أو الجهة."; return; }
    if(!topic){ st.textContent="اكتب موضوع الدورة."; return; }
    if(!/^[0-9+ ]{10,15}$/.test(ph)){ st.textContent="اكتب رقم هاتف صحيح."; return; }
    go.disabled=true; st.textContent="جاري الإرسال...";
    try{
      const resp=await fetch(CEP(),{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"private",org:org,count:cnt,topic:topic,preferred:when,name:nm,phone:"'"+ph,email:v.email||""})});
      const t=(await resp.text()).trim();
      if(t.indexOf("ok:")===0){ const ref=t.slice(3);
        document.getElementById("pst").innerHTML=`<div class="box okbox"><b>✅ تم استلام الطلب</b><p>رقم المتابعة: <span class="ref">${esc(ref)}</span></p><p class="muted">الإدارة هتراجع الطلب وترد عليك.</p></div>`;
        go.style.display="none";
      } else { st.textContent="⛔ تعذر الإرسال. حاول تاني أو راسلنا على واتساب 01111201009."; go.disabled=false; }
    }catch(e){ st.textContent="⛔ تعذر الإرسال. اتأكد من الاتصال وحاول تاني."; go.disabled=false; }
  };
}
async function bstatusPage(){
  pageShell("🔎 متابعة حجز","متابعة حجز",`<div class="box"><p>اكتب رقم الحجز (مثال: B-1A2B3C). يظهر حالة الحجز فقط.</p><input id="br" placeholder="رقم الحجز" maxlength="10" dir="ltr"><button class="btn" type="button" id="bg">عرض الحالة</button><div id="bres"></div></div>`);
  document.getElementById("bg").onclick=async()=>{
    const ref=document.getElementById("br").value.trim().toUpperCase(), o=document.getElementById("bres");
    if(!/^[BP]-[0-9A-F]{6}$/.test(ref)){ o.innerHTML="<p>الرقم غير صحيح. تأكد من كتابته زي ما وصلك.</p>"; return; }
    o.innerHTML="<p class='muted'>جاري البحث...</p>";
    const r=await jsonp(CEP()+"?action=bstatus&ref="+encodeURIComponent(ref)+"&_="+Date.now(),"bs");
    if(r&&r.status) o.innerHTML=`<div class="box"><b class="ref">${esc(r.ref)}</b><p>الحالة: <b>${esc(r.status)}</b></p>${r.course?`<p class="muted">${esc(r.course)}</p>`:""}</div>`;
    else if(r==="notfound") o.innerHTML="<p>لا يوجد طلب بالرقم ده.</p>";
    else o.innerHTML="<p>تعذر الاستعلام دلوقتي. حاول بعد شوية.</p>";
  };
}
async function bookingsPage(){
  const v = JSON.parse(localStorage.getItem("visitor")||"{}");
  pageShell("📋 حجوزات الدورات","حجوزات الدورات",`<div id="bl" class="muted">جاري التحميل...</div>`);
  const l=document.getElementById("bl"); if(!l) return;
  if(!CEP()){ l.textContent="القسم لسه مش متوصل."; return; }
  const r = await jsonp(CEP()+"?"+new URLSearchParams({action:"bookings",phone:v.phone||"",email:v.email||""}).toString(),"bk");
  if(r==="denied"||(r&&r.denied)){ l.innerHTML=`<div class="box">⛔ القسم ده لصاحب الصلاحية فقط.</div>`; return; }
  const rows=(r&&Array.isArray(r.items))?r.items:[];
  if(!rows.length){ l.innerHTML=`<div class="box">لا توجد طلبات حجز لحد الآن.</div>`; return; }
  l.innerHTML=`<div class="box"><table class="tbl"><thead><tr><th>الرقم</th><th>الاسم</th><th>الهاتف</th><th>الدورة</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>${rows.map(b=>`<tr><td dir="ltr">${esc(b.ref)}</td><td>${esc(b.name)}</td><td dir="ltr">${esc(b.phone)}</td><td>${esc(b.course||"")}</td><td>${esc(b.status||"")}</td><td><button class="btn sm" type="button" data-ref="${esc(b.ref)}" data-st="مؤكد">تأكيد</button> <button class="btn sm off" type="button" data-ref="${esc(b.ref)}" data-st="ملغي">إلغاء</button></td></tr>`).join("")}</tbody></table></div><div id="bok" class="muted"></div>`;
  l.querySelectorAll("button[data-ref]").forEach(b=>b.onclick=async()=>{
    const out=document.getElementById("bok"); out.textContent="جاري الحفظ...";
    try{
      const resp=await fetch(CEP(),{method:"POST",headers:{"Content-Type":"text/plain"},body:JSON.stringify({action:"bookingStatus",ref:b.getAttribute("data-ref"),status:b.getAttribute("data-st"),phone:v.phone||"",email:v.email||""})});
      const t=(await resp.text()).trim();
      out.textContent = t==="ok" ? "✅ اتحدث. حدّث الصفحة تشوف الحالة." : "⛔ مش مسموح أو حصل خطأ.";
    }catch(e){ out.textContent="⛔ تعذر الحفظ."; }
  });
}
function icsDownload(date,title){
  const d=String(date||"").replace(/-/g,"");
  if(!/^[0-9]{8}$/.test(d)) return;
  const body=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//El Ayat//Calendar//AR","BEGIN:VEVENT","UID:"+d+"-"+Math.random().toString(36).slice(2,8)+"@elayat","DTSTART;VALUE=DATE:"+d,"DTEND;VALUE=DATE:"+d,"SUMMARY:"+String(title||""),"END:VEVENT","END:VCALENDAR"].join("\r\n");
  const a=document.createElement("a");
  a.href="data:text/calendar;charset=utf-8,"+encodeURIComponent(body);
  a.download="event-"+d+".ics"; document.body.appendChild(a); a.click(); a.remove();
}
function calendarPage(){
  const ev=(S.events||[]).slice().sort((x,y)=>String(x.date).localeCompare(String(y.date)));
  const SAMPLE=[["2027-01-16","بداية امتحانات الشهادة الإعدادية","امتحانات"],["2027-01-28","إجازة نصف العام (تقديري)","إجازة"],["2027-02-08","بداية الفصل الدراسي الثاني (تقديري)","دراسة"],["2027-03-21","عيد الأم","مناسبة"]];
  const rows = ev.length ? ev.map(e=>[e.date,e.title,e.kind||""]) : [];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / التقويم</p><h2>📅 التقويم</h2>
  ${rows.length?`<div class="box"><b>مواعيد معتمدة</b><table class="tbl"><thead><tr><th>التاريخ</th><th>الحدث</th><th>النوع</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td><button class="btn sm" type="button" data-d="${esc(r[0])}" data-t="${esc(r[1])}">أضف للتقويم</button></td></tr>`).join("")}</tbody></table></div>`
  :`<div class="box"><b>المواعيد المعتمدة</b><p class="muted">لسه مفيش مواعيد معتمدة من الإدارة. أول ما تُعتمد هتظهر هنا بالتفصيل.</p></div>`}
  <div class="box"><b>📌 نموذج توضيحي للمواعيد — بيانات تجريبية</b>
   <p class="muted">الجدول ده للتوضيح بس (نموذج/بيانات تجريبية — تُستبدل بالحقيقي المعتمد من الإدارة).</p>
   <table class="tbl"><thead><tr><th>التاريخ</th><th>الحدث</th><th>النوع</th></tr></thead><tbody>${SAMPLE.map(r=>`<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td><button class="btn sm" type="button" data-d="${esc(r[0])}" data-t="${esc(r[1])}">أضف للتقويم</button></td></tr>`).join("")}</tbody></table>
   <p class="muted">التواريخ دي تقديرية ومش رسمية.</p></div>
  <div class="grid">
   <a class="tile" href="#/notes"><div class="ic">📚</div><b>المذكرات والملخصات</b><small>مراجعات لكل صف وترم</small></a>
   <a class="tile" href="#/library"><div class="ic">🗃️</div><b>النماذج والتعاميم</b><small>نماذج جاهزة للطباعة</small></a>
   <a class="tile" href="#/news"><div class="ic">📰</div><b>أخبار التعليم</b><small>آخر الأخبار من الصحافة</small></a>
  </div></div>`;
  document.querySelectorAll("button[data-d]").forEach(b=>b.onclick=()=>icsDownload(b.getAttribute("data-d"), b.getAttribute("data-t")));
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
let NWLIMIT=18;
function nwRender(reset){
  const list=document.getElementById("nwlist"); if(!list) return;
  if(reset!==false) NWLIMIT=18;
  const q=nrm(NW.q);
  const rows=NW.items.filter(it=>(NW.src==="all"||it.sourceId===NW.src)&&(!q||nrm((it.title||"")+" "+(it.excerpt||"")).indexOf(q)>-1));
  NW.rows=rows;
  const shown=rows.slice(0,NWLIMIT);
  list.innerHTML=rows.length
    ? shown.map(nwCard).join("")+(rows.length>NWLIMIT?`<button class="nwmore" id="nwmore">عرض المزيد (${rows.length-NWLIMIT})</button>`:"")
    : `<p class="muted">لا توجد أخبار مطابقة. جرّب كلمة أخرى أو اختر «كل المصادر».</p>`;
  const more=document.getElementById("nwmore");
  if(more) more.onclick=()=>{ NWLIMIT+=18; nwRender(false); };
  const m=document.getElementById("nwmeta"); if(m) m.textContent="عدد الأخبار المعروضة: "+Math.min(NWLIMIT,rows.length)+" من "+rows.length;
}
function nwTicker(){
  const tk=document.getElementById("ntk"); if(!tk) return;
  const items=NW.items.slice(0,20);
  if(!items.length){ tk.innerHTML=`<span class="ntk-item">لا توجد أخبار متاحة الآن.</span>`; return; }
  const one=items.map(it=>`<a class="ntk-item" href="${esc(it.url)}" target="_blank" rel="noopener"><b>${esc(it.source||"")}</b>${esc(it.title)}</a>`).join("");
  tk.innerHTML=one+one;
  const half=tk.scrollWidth/2;
  tk.style.animationDuration=Math.max(30,Math.round(half/60))+"s";
}
async function getNews(){
  const KEY="news.v1";
  try{ const c=JSON.parse(sessionStorage.getItem(KEY)||"null"); if(c&&c.d&&Date.now()-c.t<600000) return c.d; }catch(e){}
  try{ const r=await fetch("news.json",{cache:"default"}); const d=await r.json(); try{ sessionStorage.setItem(KEY,JSON.stringify({t:Date.now(),d:d})); }catch(e){} return d; }catch(e){ return null; }
}
async function newsPage(){
  pageShell("📰 الأخبار والفعاليات","الأخبار",`${announceBox(DEPTS.pr,false).replace(/<details[\s\S]*<\/details>/,"")}
  <div class="box"><b class="nwh">🗞️ أخبار التعليم من الصحافة</b>
   <p class="muted nwsub">أخبار منشورة على مواقع صحفية ومواقع تعليمية. كل خبر يفتح على مصدره الأصلي، والإدارة لا تعدّل فيه.</p>
   <div class="nticker" aria-label="شريط الأخبار"><span class="ntk-label">🗞️ الأخبار</span><div class="ntk-view"><div class="ntk-track" id="ntk"><span class="ntk-item">جاري تحميل الأخبار...</span></div></div></div>
   <input id="nws" class="nwsearch" placeholder="ابحث في الأخبار: امتحانات، إجازات، رياض أطفال..." autocomplete="off">
   <div class="bar nwchips" id="nwchips"></div>
   <div id="nwlist"><p class="muted">جاري تحميل الأخبار...</p></div>
   <p class="muted nwmeta" id="nwmeta"></p>
   <div class="note" id="nwblocked"></div></div>`);
  loadFeed(DEPTS.pr);
  let d=null;
  try{ d=await getNews(); }catch(e){ d=null; }
  if(!d||!d.items||!d.items.length){ const l=document.getElementById("nwlist"); if(l) l.innerHTML="<p class='muted'>الأخبار مش متاحة دلوقتي. جرّب تحديث الصفحة بعد شوية.</p>"; return; }
  const looksArticle=u=>{try{const url=new URL(u);const q=url.pathname+url.search;return /\d{4}-\d{2}-\d{2}/.test(q)||/\/(20\d{2})\//.test(q)||/[?&]p=\d+/.test(q)||/\d{4,}/.test(q);}catch(e){return false;}};
  NW.items=d.items.filter(it=>looksArticle(it.url));
  nwTicker();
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
function faqPage(){
  const F=(S.faq||[]).slice();
  const EXTRA=[
    ["إزاي أطلب نقل لابني؟","النقل بيتم عن طريق المدرسة والإدارة التعليمية حسب الأوراق المطلوبة. الأوراق الرسمية هتُنشر هنا بعد اعتمادها من الإدارة.","نقل وقيد"],
    ["هل الموقع بيصدر شهادات أو إفادات؟","لأ. الموقع للتعريف والنماذج والاستفسارات فقط. الشهادات والإفادات بتُصدر من المدرسة أو الإدارة.","نقل وقيد"],
    ["هل في أي دفع على الموقع؟","لأ، مفيش أي دفع أونلاين على الموقع. الحجز أو الطلب بيتبعت للإدارة وبتراجعه.","عام"],
    ["إزاي أحجز في دورة؟","من صفحة «الدورات المتاحة» اختار الدورة وابعت طلب حجز، وهتاخد رقم متابعة. الحجز بيتأكد من الإدارة.","دورات"],
    ["مين اللي بيشوف بياناتي؟","الإدارة فقط. البيانات بتتحفظ في ملفات خاصة وما بتُنشرش على الموقع.","عام"],
    ["إزاي أبلّغ عن خطأ في الموقع؟","راسلنا على واتساب 01111201009 واكتب الصفحة والمشكلة.","عام"]
  ];
  const ALL=F.map(x=>[x.q,x.a,"عام"]).concat(EXTRA);
  pageShell("❓ دليل الإجراءات والأسئلة الشائعة","الأسئلة الشائعة",`<div class="box"><b>🔎 دوّر على سؤالك</b>
   <input id="fqs" class="nwsearch" placeholder="اكتب كلمة: نقل، شكوى، مذكرات، دورة، نتائج..." autocomplete="off">
   <div class="bar nwchips" id="fqc"></div></div>
   <div id="fql">${ALL.map(x=>`<details class="box fqbox"><summary><b>${esc(x[0])}</b></summary><p>${esc(x[1])}</p></details>`).join("")}</div>
   <div class="note">الأوراق المطلوبة لكل إجراء (نقل، قيد، غيره) ستُضاف هنا بعد اعتمادها من الإدارة. لا نكتب شروطا غير مؤكدة.</div>`);
  const cats=["الكل"].concat([...new Set(ALL.map(x=>x[2]))]);
  let cat="الكل";
  const list=document.getElementById("fql"), chips=document.getElementById("fqc"), inp=document.getElementById("fqs");
  const draw=()=>{
    const q=nrm((inp&&inp.value||"").trim());
    const rows=ALL.filter(x=>(cat==="الكل"||x[2]===cat)&&(!q||nrm(x[0]+" "+x[1]).includes(q)));
    list.innerHTML=rows.length?rows.map(x=>`<details class="box fqbox"><summary><b>${esc(x[0])}</b></summary><p>${esc(x[1])}</p></details>`).join(""):`<div class="box muted">مفيش سؤال مطابق. جرّب كلمة تانية أو ابعتلنا على واتساب.</div>`;
  };
  if(chips) chips.innerHTML=cats.map(c=>`<button type="button" class="chip${c===cat?" on":""}" data-c="${esc(c)}">${esc(c)}</button>`).join("");
  if(chips) chips.querySelectorAll(".chip").forEach(b=>b.onclick=()=>{ cat=b.getAttribute("data-c"); chips.querySelectorAll(".chip").forEach(x=>x.classList.toggle("on",x===b)); draw(); });
  if(inp) inp.oninput=draw;
}
function govPage(){
  const G=(S.gov||[]);
  const results=G.filter(x=>/نتيج/.test(x.t+x.d));
  const rest=G.filter(x=>!/نتيج/.test(x.t+x.d));
  pageShell("🔗 خدمات الوزارة الرسمية","خدمات الوزارة",`<div class="note">روابط لمواقع رسمية خارجية. نتائج الطلاب وغيابهم تُعرض هناك فقط، وليس على هذا الموقع.</div>
  ${results.length?`<div class="box"><b>🎓 نتيجة الطالب</b><p class="muted">الاستعلام بيتم من موقع الوزارة الرسمي برقم الجلوس أو بيانات التلميذ.</p>${results.map(x=>`<p><a class="btn" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.t)}</a></p>`).join("")}</div>`:""}
  <div class="box"><b>🏛️ مواقع وخدمات</b>${rest.map(x=>`<a class="sc" href="${esc(x.url)}" target="_blank" rel="noopener"><span><b>${esc(x.t)}</b><br><small>${esc(x.d)}</small></span><span>فتح ←</span></a>`).join("")}</div>
  <div class="grid">
   <a class="tile" href="#/news"><div class="ic">📰</div><b>أخبار التعليم</b><small>آخر الأخبار من الصحافة</small></a>
   <a class="tile" href="#/notes"><div class="ic">📚</div><b>المذكرات والملخصات</b><small>مراجعات لكل صف</small></a>
   <a class="tile" href="#/calendar"><div class="ic">📅</div><b>التقويم</b><small>مواعيد الامتحانات</small></a>
  </div>`);
}
async function directorPage(){
  const v=JSON.parse(localStorage.getItem("visitor")||"{}");
  pageShell("📊 لوحة مدير الإدارة","لوحة المدير",`<div id="dsh"><p class="muted">جاري التحميل...</p></div>`);
  const d=await jsonp(S.visitorsEndpoint+"?"+new URLSearchParams({action:"dash",name:v.name||"",phone:v.phone||"",email:v.email||""}).toString(),"d");
  const o=document.getElementById("dsh");
  const help=`<div class="box"><b>الصفحة دي لمدير الإدارة بس</b><p>بتعرض أرقام إجمالية: عدد الزوار، الملفات المرفوعة، طلبات التنسيق المنتظرة، وحالات الشكاوى، والطلبات المتأخرة 3 أيام أو أكتر.</p><p class="muted">مفيش أسماء ولا نصوص شكاوى ولا ملفات طلاب — أرقام فقط.</p><p><a class="btn" href="#/">العودة للرئيسية</a></p></div>`;
  if(d==="denied"){ o.innerHTML="<div class='note'>⛔ مش مسموح لك تشوف الأرقام دي.</div>"+help; return; }
  if(!d||typeof d!=="object"){ o.innerHTML="<div class='note'>تعذر تحميل الأرقام دلوقتي.</div>"+help; return; }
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
  <div class="box"><b>⏱️ معلمو أجر وحصة</b><p>اسأل هل تم صرف شهورك.</p>${btn("hourly_check","استعلام الحصة")}</div></div>
  <div class="box"><b>📝 خطوات الاستفسار عن مستحقاتك</b><ol class="steps"><li>اختار النموذج المناسب (سؤال عام أو استعلام حصة).</li><li>اكتب اسمك ورقم هاتفك والمدرسة.</li><li>اكتب الشهر أو البند اللي بتسأل عنه بالتفصيل.</li><li>تابع الرد على نفس بياناتك من القسم.</li></ol></div>
  <div class="box"><b>❓ أسئلة شائعة عن الصرف</b>
   <details class="fq"><summary>هل الموقع بيحوّل أي مبالغ؟</summary><p>لأ. مفيش أي دفع أو تحويل على الموقع. القسم للمعلومات والاستفسارات فقط.</p></details>
   <details class="fq"><summary>إمتى تنزل المرتبات والحوافز؟</summary><p>المواعيد بتُحدّث من قسم الصرف وتظهر في الجدول فوق. أي موعد غير معتمد مش بنكتبه.</p></details>
   <details class="fq"><summary>أنا معلم أجر وحصة، أسأل فين؟</summary><p>من نموذج «استعلام الحصة» فوق، واكتب الشهور اللي بتسأل عنها.</p></details></div></div>`;
  wireAnnounce(DEPTS.pay,false);
}
function reg(){
  const dopts = Object.values(DEPTS).concat(["مدير الإدارة"]);
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${S.name}</h1><p>أهلا بك. سجّل بياناتك للدخول</p></div></div>
  <div class="wrap"><div class="box reg"><h2>تسجيل الدخول</h2>
  <div id="g_id_signin"></div><p class="muted">أو أدخل بياناتك يدويا (لمن ليس لديه حساب جوجل):</p>
  <form id="rf"><input id="rn" placeholder="الاسم" required><input id="re" type="email" placeholder="البريد الإلكتروني (اختياري)"><input id="rp" type="tel" inputmode="tel" placeholder="رقم الهاتف" required pattern="[0-9+ ]{10,15}">
  <select id="rd"><option value="">القسم الذي تتبعه (للعاملين فقط - اختياري)</option>${dopts.map(d=>`<option>${d}</option>`).join("")}</select>
  <select id="rr"><option value="">الصفة (اختياري)</option>${ROLE_OPTS.map(d=>`<option>${d}</option>`).join("")}</select>
  <button class="btn" type="submit">دخول</button></form>
  <div class="note">🔒 بياناتك محفوظة بخصوصية تامة لدى الإدارة فقط، ولا تُنشر ولا تُشارك مع أي جهة أخرى. العاملون: اختيارك للقسم يرسل طلب صلاحية نشر لمدير الإدارة، وهو وحده من يعتمدها.</div></div></div>`;
  const done = (v)=>{ localStorage.setItem("visitor", JSON.stringify(v)); if(S.visitorsEndpoint){ try{fetch(S.visitorsEndpoint,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain"},body:JSON.stringify(Object.assign({action:"register"},v))});}catch(e){} } route(); };
  document.getElementById("rf").onsubmit=e=>{e.preventDefault();done({name:rn.value.trim(),email:re.value.trim(),phone:rp.value.trim(),dept:rd.value,role:rr.value,via:"manual",ts:new Date().toISOString()});};
  const initG=(n)=>{ if(!S.googleClientId) return; if(!window.google||!google.accounts){ if(n<40) setTimeout(()=>initG(n+1),250); return; }  google.accounts.id.initialize({client_id:S.googleClientId,callback:r=>{ const p=JSON.parse(decodeURIComponent(escape(atob(r.credential.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))))); const ph=prompt("أدخل رقم هاتفك"); if(!ph)return; done({name:p.name,email:p.email,phone:ph,dept:document.getElementById("rd").value,role:document.getElementById("rr").value,via:"google",token:r.credential,ts:new Date().toISOString()});}}); google.accounts.id.renderButton(document.getElementById("g_id_signin"),{theme:"filled_blue",size:"large",text:"signin_with",locale:"ar"});  }; initG(0);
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
  document.body.classList.toggle("regpage",!localStorage.getItem("visitor"));
  if(!localStorage.getItem("visitor")) return reg();
  const h = location.hash.replace(/^#\/?/,"").split("/");
  window.scrollTo(0,0);
  if(h[0]==="role"&&roles[h[1]]) return roles[h[1]].school?picker(h[1]):staff(h[1]);
  if(h[0]==="school") return school(h[1],h[2]||"school");
  if(h[0]==="pay") return pay();
  if(h[0]==="pr") return pr();
  if(h[0]==="admins") return admins();
  if(h[0]==="teachers") return teachers();
  if(h[0]==="complaint") return complaintPage(h[1]);
  if(h[0]==="track") return trackPage();
  if(h[0]==="directory") return directoryPage();
  if(h[0]==="courses") return coursesPage();
  if(h[0]==="book") return bookPage(h[1]);
  if(h[0]==="private") return privatePage();
  if(h[0]==="bstatus") return bstatusPage();
  if(h[0]==="bookings") return bookingsPage();
  if(h[0]==="calendar") return calendarPage();
  if(h[0]==="news") return newsPage();
  if(h[0]==="library") return libraryPage();
  if(h[0]==="notes") return notesPage();
  if(h[0]==="faq") return faqPage();
  if(h[0]==="gov") return govPage();
  if(h[0]==="links") return linksPage(h[1]);
  if(h[0]==="director") return directorPage();
  gate();
}
document.getElementById("wa").href=S.whatsapp; document.getElementById("ph").textContent=S.phone;
document.getElementById("own").textContent=S.owner; document.getElementById("nm").textContent=S.name;
document.title=S.name; window.onhashchange=route; route(); loadTicker();
if(localStorage.getItem("visitor")){const b=document.getElementById("who");if(b){b.innerHTML="<a href='#' id='lo'>تسجيل خروج</a>";document.getElementById("lo").onclick=e=>{e.preventDefault();localStorage.removeItem("visitor");route();b.innerHTML="";};}}
})();
