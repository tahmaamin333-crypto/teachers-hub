(async function(){
const S = window.SITE, app = document.getElementById("app");
const schools = await (await fetch("schools.json?v=1")).json();
const F = k => S.forms[k];
const btn = (k, label, cls="") => F(k)
  ? `<a class="btn ${cls}" href="${F(k)}" target="_blank" rel="noopener">${label}</a>`
  : `<span class="btn off">${label} (قيد الإعداد)</span>`;
const roles = {
  student:{ic:"🎓",n:"طالب",d:"ملفات ومذكرات مدرستك",school:true},
  parent:{ic:"👪",n:"ولي أمر",d:"مدرسة ابنك + إرسال رسالة أو شكوى",school:true},
  school:{ic:"🏫",n:"مدرسة / معلم",d:"بوابة مدرستك ورفع الملفات",school:true},
  finance:{ic:"💼",n:"التوجيه المالي",d:"زيارات التوجيه المالي والحسابات"},
  follow:{ic:"📋",n:"المتابعة",d:"تسجيل زيارات المتابعة للمدارس"},
  plan:{ic:"🗂️",n:"التخطيط",d:"أنشطة وأسئلة قسم التخطيط"}
};
const depts = ["مدير الإدارة","التوجيه المالي","المتابعة","التخطيط","الحسابات والمدفوعات","أخرى"];
function gate(){
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${S.name}</h1><p>اختر من أنت لنوصلك للمكان المناسب</p></div></div>
  <div class="wrap"><h2>أنا...</h2><div class="grid">${Object.entries(roles).map(([k,r])=>
   `<a class="tile" href="#/role/${k}"><div class="ic">${r.ic}</div><b>${r.n}</b><small>${r.d}</small></a>`).join("")}
   <a class="tile" href="#/pay"><div class="ic">💳</div><b>الحسابات والسداد</b><small>معلومات وطلب سداد</small></a></div>
   <div class="note">الموقع العام يعرض معلومات غير حساسة فقط. بيانات الطلاب والزيارات والشكاوى تُحفظ في نماذج وملفات خاصة على جوجل ولا تظهر هنا.</div></div>`;
}
function picker(role){
  const r = roles[role];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p><h2>اختر مدرستك</h2>
  <div class="bar"><input id="q" placeholder="ابحث باسم المدرسة أو القرية"><select id="st"><option value="">كل المراحل</option>${[...new Set(schools.map(s=>s.stage))].map(x=>`<option>${x}</option>`).join("")}</select></div>
  <div id="list"></div></div>`;
  const draw = ()=>{
    const q=document.getElementById("q").value.trim(), st=document.getElementById("st").value;
    const l=schools.filter(s=>(!st||s.stage===st)&&(!q||(s.name+s.village).includes(q)));
    document.getElementById("list").innerHTML = (l.length?l.map(s=>`<a class="sc" href="#/school/${s.id}/${role}"><span><b>${s.name}</b> <span class="tag">${s.stage}</span> <small>${s.village}</small></span><span>دخول ←</span></a>`).join(""):"<p>لا توجد نتائج</p>");
  };
  document.getElementById("q").oninput=draw; document.getElementById("st").onchange=draw; draw();
}
function staff(role){
  const r = roles[role];
  const items = {
    follow:[["visit_log","تسجيل زيارة متابعة لمدرسة"],["activity","كتابة نشاط للمتابعة"],["question","سؤال لقسم المتابعة"]],
    finance:[["finance_visit","تسجيل زيارة توجيه مالي"],["activity","كتابة نشاط للتوجيه المالي"],["question","سؤال للتوجيه المالي"]],
    plan:[["activity","كتابة نشاط للتخطيط"],["question","سؤال لقسم التخطيط"]]
  }[role];
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / ${r.n}</p><h2>قسم ${r.n}</h2>
  <div class="box">${items.map(i=>`<p>${btn(i[0],i[1])}</p>`).join("")}</div>
  <div class="note">النماذج هنا مقفولة على حسابات جوجل المصرح لها فقط، والإجابات تُحفظ في جدول خاص بالقسم.</div></div>`;
}
function school(id, role){
  const s = schools.find(x=>x.id==id); if(!s) return gate();
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / <a href="#/role/${role}">اختيار المدرسة</a> / ${s.name}</p>
  <h2>${s.name}</h2><span class="tag">${s.stage}</span> <small>${s.village}</small>
  <div class="grid" style="margin-top:16px">
   <div class="box"><b>📋 زيارات المتابعة</b><p>سجل زيارات المتابعة لهذه المدرسة.</p>${btn("visit_log","تسجيل زيارة")}</div>
   <div class="box"><b>💼 التوجيه المالي</b><p>زيارات وملاحظات التوجيه المالي.</p>${btn("finance_visit","تسجيل زيارة")}</div>
   <div class="box"><b>🎓 متابعة الطلاب</b><p>متابعة طلاب المدرسة.</p>${btn("student_follow","فتح النموذج")}</div>
   <div class="box"><b>📚 رفع ملفات للطلاب</b><p>للمعلمين: ارفع مذكرة أو ملف تعليمي لطلابك.</p>${btn("teacher_upload","رفع ملف")}</div>
   <div class="box"><b>✉️ رسالة أو شكوى</b><p>لولي الأمر: أرسل رسالة للقسم المناسب.</p>${btn("parent_message","إرسال رسالة")}</div>
  </div>
  <div class="note">اذكر اسم المدرسة في النموذج: <b>${s.name}</b></div></div>`;
}
function pay(){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / الحسابات والسداد</p><h2>الحسابات والسداد الإلكتروني</h2>
  <div class="box"><p>هذا القسم للتعريف بطرق السداد المعتمدة وإرسال طلب سداد أو استفسار. السداد الإلكتروني الفعلي من خلال الموقع غير مفعّل حاليا، ويحتاج مزود دفع معتمد وحساب رسمي.</p>${btn("payment_request","طلب سداد / استفسار")}</div></div>`;
}
function route(){
  const h = location.hash.replace(/^#\/?/,"").split("/");
  window.scrollTo(0,0);
  if(h[0]==="role"&&roles[h[1]]) return roles[h[1]].school?picker(h[1]):staff(h[1]);
  if(h[0]==="school") return school(h[1],h[2]||"school");
  if(h[0]==="pay") return pay();
  gate();
}
document.getElementById("wa").href=S.whatsapp; document.getElementById("ph").textContent=S.phone;
document.getElementById("own").textContent=S.owner; document.getElementById("nm").textContent=S.name;
document.title=S.name; window.onhashchange=route; route();
})();
