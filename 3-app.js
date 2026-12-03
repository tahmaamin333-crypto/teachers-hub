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
  plan:{ic:"🗂️",n:"التخطيط",d:"أنشطة وأسئلة قسم التخطيط"},
  hr:{ic:"🧾",n:"شؤون العاملين",d:"طلبات بيانات من المدارس"}
};
const depts = ["مدير الإدارة","التوجيه المالي","المتابعة","التخطيط","الحسابات والمدفوعات","أخرى"];
function gate(){
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${S.name}</h1><p>اختر من أنت لنوصلك للمكان المناسب</p></div></div>
  <div class="wrap"><h2>أنا...</h2><div class="grid">${Object.entries(roles).map(([k,r])=>
   `<a class="tile" href="#/role/${k}"><div class="ic">${r.ic}</div><b>${r.n}</b><small>${r.d}</small></a>`).join("")}
   <a class="tile" href="#/pay"><div class="ic">💳</div><b>الصرف والحوافز</b><small>مواعيد الصرف وأسئلة العاملين</small></a></div>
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
  const r = roles[role];
  const items = {
    follow:[["visit_log","تسجيل زيارة متابعة لمدرسة"],["activity","كتابة نشاط للمتابعة"],["question","سؤال لقسم المتابعة"]],
    finance:[["finance_visit","تسجيل زيارة توجيه مالي"],["activity","كتابة نشاط للتوجيه المالي"],["question","سؤال للتوجيه المالي"]],
    plan:[["activity","كتابة نشاط للتخطيط"],["question","سؤال لقسم التخطيط"]],
    hr:[["data_request","إرسال طلب بيانات لمدارس (اختيار المدارس من قائمة)"],["question","سؤال لشؤون العاملين"],["activity","كتابة نشاط لشؤون العاملين"]]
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
   <div class="box"><b>🧾 ردّ على طلب بيانات</b><p>للمدرسة: الرد على طلب شؤون العاملين.</p>${btn("school_reply","إرسال البيانات")}</div>
   <div class="box"><b>✉️ رسالة أو شكوى</b><p>لولي الأمر: اختر القسم ثم أرسل.</p><select id="dp">${depts.map(d=>`<option>${d}</option>`).join("")}</select><p></p>${btn("parent_message","إرسال رسالة")}</div>
  </div>
  <div class="note">اذكر اسم المدرسة في النموذج: <b>${s.name}</b></div></div>`;
}
function pay(){
  app.innerHTML = `<div class="wrap"><p class="crumb"><a href="#/">الرئيسية</a> / الصرف والحوافز</p><h2>قسم الصرف الإلكتروني للعاملين</h2>
  <div class="note">هذا القسم للمعلومات والاستفسارات فقط. لا توجد أي عمليات دفع على الموقع.</div>
  <div class="box"><b>📅 مواعيد الصرف</b><table style="width:100%;margin-top:8px;border-collapse:collapse">${(S.payDates||[]).map(d=>`<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0">${d.item}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0">${d.when}</td></tr>`).join("")}</table></div>
  <div class="grid"><div class="box"><b>❓ سؤال عن الحوافز أو المستحقات</b><p>لجميع العاملين.</p>${btn("pay_question","اسأل الآن")}</div>
  <div class="box"><b>⏱️ معلمو أجر وحصة</b><p>اسأل هل تم صرف شهورك.</p>${btn("hourly_check","استعلام الحصة")}</div></div></div>`;
}
function reg(){
  app.innerHTML = `<div class="hero"><div class="wrap"><h1>${S.name}</h1><p>أهلا بك. سجّل بياناتك للدخول</p></div></div>
  <div class="wrap"><div class="box reg"><h2>تسجيل الدخول</h2>
  <div id="g_id_signin"></div><p class="muted">أو أدخل بياناتك يدويا (لمن ليس لديه حساب جوجل):</p>
  <form id="rf"><input id="rn" placeholder="الاسم" required><input id="re" type="email" placeholder="البريد الإلكتروني (اختياري)"><input id="rp" type="tel" inputmode="tel" placeholder="رقم الهاتف" required pattern="[0-9+ ]{10,15}"><button class="btn" type="submit">دخول</button></form>
  <div class="note">🔒 بياناتك محفوظة بخصوصية تامة لدى الإدارة فقط، ولا تُنشر ولا تُشارك مع أي جهة أخرى.</div></div></div>`;
  const done = (v)=>{ localStorage.setItem("visitor", JSON.stringify(v)); if(S.visitorsEndpoint){ try{fetch(S.visitorsEndpoint,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain"},body:JSON.stringify(v)});}catch(e){} } route(); };
  document.getElementById("rf").onsubmit=e=>{e.preventDefault();done({name:rn.value.trim(),email:re.value.trim(),phone:rp.value.trim(),via:"manual",ts:new Date().toISOString()});};
  if(S.googleClientId && window.google){ google.accounts.id.initialize({client_id:S.googleClientId,callback:r=>{ const p=JSON.parse(decodeURIComponent(escape(atob(r.credential.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))))); const ph=prompt("أدخل رقم هاتفك"); if(!ph)return; done({name:p.name,email:p.email,phone:ph,via:"google",token:r.credential,ts:new Date().toISOString()});}}); google.accounts.id.renderButton(document.getElementById("g_id_signin"),{theme:"filled_blue",size:"large",text:"signin_with",locale:"ar"}); }
}
function route(){
  if(!localStorage.getItem("visitor")) return reg();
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
if(localStorage.getItem("visitor")){const v=JSON.parse(localStorage.getItem("visitor"));const b=document.getElementById("who");if(b){b.textContent="مرحبا "+v.name;}}
})();
