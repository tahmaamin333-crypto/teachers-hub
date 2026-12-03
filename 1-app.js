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
  school:{ic:"🏫",n:"مدرسة / معلم",d:"بوابة مدرستك ورفع الملفات",school:true},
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
function coordForm(kind){
  return `<div class="box"><b>📝 تحديث بياناتك بنفسك</b>
   <p class="muted">اختر مدرستك المسجلة حاليا والمدرسة الصحيحة التي تعمل بها فعلا، ثم اضغط حفظ. يُحفظ طلبك في سجل خاص بالإدارة يراجعه مدير الإدارة مع بيانات البرنامج الأصلية.</p>
   <select id="ccur"><option value="">مدرستك المسجلة حاليا (اتركها فارغة إن لم تكن مسجلا)</option>${schools.map(s=>`<option>${s.name}</option>`).join("")}</select>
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
    st.textContent = "✅ تم إرسال طلبك. سيظهر في سجلك خلال لحظات.";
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
   <p>${r.current?"من: "+esc(r.current)+" → ":""}${esc(r.correct||"")}${r.notes?"<br><small>"+esc(r.notes)+"</small>":""}</p></div>`).join("");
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
function gate(){
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${S.name}</h1><p>اختر من أنت لنوصلك للمكان المناسب</p></div></div>
  <div class="wrap"><h2>أنا...</h2><div class="grid">${Object.entries(roles).map(([k,r])=>
   `<a class="tile" href="#/role/${k}"><div class="ic">${r.ic}</div><b>${r.n}</b><small>${r.d}</small></a>`).join("")}
   <a class="tile" href="#/pr"><div class="ic">📢</div><b>العلاقات العامة</b><small>أخبار وفعاليات الإدارة بالصور</small></a>
   <a class="tile" href="#/pay"><div class="ic">💳</div><b>الصرف والحوافز</b><small>مواعيد الصرف وأسئلة العاملين</small></a>
   <a class="tile" href="#/admins"><div class="ic">🏗️</div><b>تنسيق الإداريين</b><small>أعداد الفصول والعجز والزيادة بالمدارس</small></a>
   <a class="tile" href="#/teachers"><div class="ic">👨‍🏫</div><b>تنسيق المعلمين</b><small>تحت الإنشاء</small></a></div>
   <div class="note">الموقع العام يعرض معلومات غير حساسة فقط. بيانات الطلاب والزيارات والشكاوى تُحفظ في نماذج وملفات خاصة على جوجل ولا تظهر هنا.</div></div>`;
}
function picker(role){
  const r = roles[role];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p><h2>اختر مدرستك</h2>
  <div class="bar"><input id="q" placeholder="ابحث باسم المدرسة أو القرية"><select id="st"><option value="">كل المراحل</option>${[...new Set(schools.map(s=>s.stage))].map(x=>`<option>${x}</option>`).join("")}</select></div>
  <div class="box"><b>أو اختر من القائمة:</b> <select id="dd"><option value="">-- اختر المدرسة --</option>${schools.map(s=>`<option value="${s.id}">${s.name}</option>`).join("")}</select></div><div id="list"></div></div>`;
  document.getElementById("dd").onchange=e=>{if(e.target.value)location.hash="#/school/"+e.target.value+"/"+role};
  const draw = ()=>{
    const q=document.getElementById("q").value.trim(), st=document.getElementById("st").value;
    const l=schools.filter(s=>(!st||s.stage===st)&&(!q||(s.name+s.village).includes(q)));
    document.getElementById("list").innerHTML = (l.length?l.map(s=>`<a class="sc" href="#/school/${s.id}/${role}"><span><b>${s.name}</b> <span class="tag">${s.stage}</span> <small>${s.village}</small></span><span>دخول ←</span></a>`).join(""):"<p>لا توجد نتائج</p>");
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
  wireCoord("إداري");
}
function teachers(){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / تنسيق المعلمين</p><h2>👨‍🏫 تنسيق المعلمين</h2>
  <div class="box" style="text-align:center;padding:40px"><div class="ic" style="font-size:48px">🚧</div><b>تحت الإنشاء</b><p class="muted">سيعرض هذا القسم تنسيق المعلمين مقسما حسب الفئات، ومصدر بياناته حاليا برنامج تنسيق الإداريين.</p>
  <div class="tags"><span class="tag">ابتدائي</span> <span class="tag">إعدادي</span> <span class="tag">ثانوي</span> <span class="tag">فئات أخرى</span></div></div>
  ${coordForm("معلم")}</div>`;
  wireCoord("معلم");
}
function school(id, role){
  const s = schools.find(x=>x.id==id); if(!s) return gate();
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / <a href="#/role/${role}">اختيار المدرسة</a> / ${s.name}</p>
  <h2>${s.name}</h2><span class="tag">${s.stage}</span> <small>${s.village}</small>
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
   <p class="muted"><small>صورة مذكرة (تُضغط تلقائيا لتصغير الحجم) أو ملف PDF / Word حتى 7 ميجا. يُسجل الرفع باسمك ورقم هاتفك المسجل.</small></p></div>
   <div class="box"><b>🧾 ردّ على طلب بيانات</b><p>للمدرسة: الرد على طلب شؤون العاملين.</p>${btn("school_reply","إرسال البيانات")}</div>
   <div class="box"><b>✉️ رسالة أو شكوى</b><p>لولي الأمر: اختر القسم ثم أرسل.</p><select id="dp">${depts.map(d=>`<option>${d}</option>`).join("")}</select><p></p>${btn("parent_message","إرسال رسالة")}</div>
  </div>
  <div class="note">يُحفظ الملف باسم مدرستك تلقائيا: <b>${s.name}</b></div></div>`;
  tfSel = null;
  document.getElementById("bcam").onclick = ()=>document.getElementById("tfile").click();
  document.getElementById("bfiles").onclick = ()=>document.getElementById("tfile2").click();
  document.getElementById("tfile").onchange = e=>tfPick(e.target.files[0]);
  document.getElementById("tfile2").onchange = e=>tfPick(e.target.files[0]);
  document.getElementById("bup").onclick = ()=>sendTeacherFile(s.name);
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
  const top=all.filter(p=>p.text).slice(0,10);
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
  gate();
}
document.getElementById("wa").href=S.whatsapp; document.getElementById("ph").textContent=S.phone;
document.getElementById("own").textContent=S.owner; document.getElementById("nm").textContent=S.name;
document.title=S.name; window.onhashchange=route; route(); loadTicker();
if(localStorage.getItem("visitor")){const v=JSON.parse(localStorage.getItem("visitor"));const b=document.getElementById("who");if(b){b.textContent="مرحبا "+v.name;}}
})();
