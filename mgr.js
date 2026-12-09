/* دخول أصحاب الصلاحيات: رقم التليفون + كود دخول، والاتنين بيتقارنوا ببصمة SHA-256.
   الأرقام والأكواد مش مكتوبين في الملف، فمش ظاهرين لأي حد بيقرا كود الموقع.
   كل دور له كود خاص ومستوى خاص، والصلاحيات محصورة في القسم بتاعه. */
(function(){
  var ROLES = [
    { id:"director", phoneHash:"8fbcf95e327b237f015787b26b73d0abc1c86faf747fe4c678cff95415c7bcf1",
      codeHash:"dde44c291a15b606a29dee5f11ee25b0ccd400724da6a92a17af4d686d1265f0",
      dept:"مدير الإدارة", level:"director", go:"#/director", hint:"461", label:"مدير الإدارة" },
    { id:"pr", phoneHash:"16dc208bd47e85720166bb3d4e3a9d2f3eaa1ed5fd7690bc160d291ae7a2f74f",
      codeHash:"3b05dab27f94306c8239404274d9efad95122f3b283981e30dca8c8875186fd0",
      dept:"العلاقات العامة", level:"pr", go:"#/pr", hint:"320", label:"مسؤول العلاقات العامة" },
    { id:"coord", phoneHash:"6a0d5fc10e47ce8de814304705e7875851aa1b3ce3fd852c44a66fd0a179f38f",
      codeHash:"9f4ace60de4ffc0680bcd3cfc98687bf822b806921715197995168ffb23d7e73",
      dept:"تنسيق الإداريين", level:"coord", go:"#/admins", hint:"917", label:"مسؤول تنسيق الإداريين" }
  ];
  /* كل أقسام الموقع — الاختيار هنا بيسجل الصفة بس، ومفيش كود ولا صلاحيات زيادة */
  var SECTIONS = ["التوجيه المالي والإداري","المتابعة","التخطيط","شؤون العاملين","التخطيط والشؤون",
    "الصرف والحوافز","تنسيق المعلمين","تنسيق الإداريين","العلاقات العامة","إعلانات","المدارس",
    "معلم بمدرسة","مجتمع","الإدارة"];
  var CODEKEY = "mgr_code";
  var LEVELKEY = "mgr_level";
  function say(t){ var st=document.getElementById("jstat"); if(st) st.textContent=t; }
  function hex(buf){ return Array.prototype.map.call(new Uint8Array(buf), function(b){ return ("0"+b.toString(16)).slice(-2); }).join(""); }
  function sha(s){
    var enc = new TextEncoder().encode(s);
    return crypto.subtle.digest("SHA-256", enc).then(hex);
  }
  function enhance(){
    var f = document.getElementById("jf");
    if(!f || f.getAttribute("data-mgr")==="1") return;
    if(!document.getElementById("jnid")) return;
    var stat = document.getElementById("jstat");
    if(!stat) return;
    f.setAttribute("data-mgr","1");
    var box = document.createElement("div");
    box.innerHTML = '<label>الصفة عند التسجيل</label>'
      + '<select id="mgrrole">'
      + '<option value="">موظف عادي</option>'
      + '<option value="director">مدير الإدارة</option>'
      + '<option value="pr">مسؤول العلاقات العامة</option>'
      + '<option value="coord">مسؤول تنسيق الإداريين</option>'
      + SECTIONS.map(function(x){ return '<option value="s:' + x + '">' + x + '</option>'; }).join("")
      + '</select>'
      + '<div id="mgrbox" style="display:none">'
      + '<label>رقم التليفون المسجّل <span class="muted" id="mgrhint"></span></label>'
      + '<input id="jmgrphone" type="tel" inputmode="numeric" maxlength="15" dir="ltr" placeholder="01xxxxxxxxx">'
      + '<label>كود الدخول</label>'
      + '<input id="jmgrk" dir="ltr" maxlength="40" placeholder="الكود اللي استلمته من الإدارة">'
      + '<p class="muted" style="margin:0">محتاج الرقم والكود مع بعض. الرقم لوحده مش كفاية.</p>'
      + '</div>';
    stat.parentNode.insertBefore(box, stat);
    document.getElementById("mgrrole").onchange = function(){
      var v = this.value, b = document.getElementById("mgrbox"), r = roleById(v);
      b.style.display = r ? "" : "none";
      var hint = document.getElementById("mgrhint");
      if(hint) hint.textContent = r ? ("(آخر ٣ أرقام " + r.hint + ")") : "";
      try{
        if(v.indexOf("s:") === 0){ sessionStorage.setItem("chosen_section", v.slice(2)); }
        else { sessionStorage.removeItem("chosen_section"); }
      }catch(e){}
      if(!r){ document.getElementById("jmgrphone").value = ""; document.getElementById("jmgrk").value = ""; }
    };
  }
  function roleById(id){
    for(var i=0;i<ROLES.length;i++){ if(ROLES[i].id === id) return ROLES[i]; }
    return null;
  }
  function mgrLogin(){
    var name  = (document.getElementById("jname").value||"").trim();
    var phone = (document.getElementById("jphone").value||"").trim();
    var email = (document.getElementById("jemail").value||"").trim();
    var sel   = (document.getElementById("mgrrole").value||"").trim();
    var mp    = (document.getElementById("jmgrphone").value||"").replace(/\D/g,"");
    var code  = (document.getElementById("jmgrk").value||"").trim();
    if(!sel){ say("اختار الصفة الأول."); return; }
    if(name.length < 3){ say("اكتب اسمك بالكامل."); return; }
    if(mp.length < 10){ say("اكتب رقم التليفون كامل."); return; }
    if(!code){ say("اكتب كود الدخول."); return; }
    if(!(window.crypto && crypto.subtle)){ say("المتصفح ده مش بيدعم التحقق الآمن. افتح الموقع على https."); return; }
    say("بنتحقق من الرقم والكود...");
    Promise.all([sha(mp), sha(code)]).then(function(r){
      var hit = roleById(sel);
      if(hit && (r[0] !== hit.phoneHash || r[1] !== hit.codeHash)) hit = null;
      if(!hit){
        say("❌ الرقم أو الكود مش مظبوط. لو الكود مش معاك كلّم الإدارة على واتساب.");
        return;
      }
      var token = hit.id + "-" + r[0].slice(0,12);
      var ses = {role:"staff", name:name, phone:(phone||mp), email:email, schools:[],
        staff:{verified:true, dept:hit.dept, level:hit.level, token:token, at:new Date().toISOString()},
        ts:new Date().toISOString()};
      try{
        localStorage.setItem("session", JSON.stringify(ses));
        localStorage.setItem("session_profile", JSON.stringify(ses));
        localStorage.setItem("visitor", JSON.stringify({name:ses.name, phone:ses.phone, email:ses.email}));
        document.cookie = "th_uid=" + encodeURIComponent(JSON.stringify(ses)) + ";path=/;max-age=" + (730*86400) + ";SameSite=Lax" + (location.protocol === "https:" ? ";Secure" : "");
      }catch(e){ say("⚠️ المتصفح مانع الحفظ على الجهاز: " + (e && e.message ? e.message : e)); return; }
      try{ if(typeof postRegister === "function"){ postRegister({name:name, phone:(phone||mp), email:email, dept:hit.dept, role:hit.label, via:"gate-"+hit.id}); } }catch(e){}
      try{ sessionStorage.setItem(CODEKEY, code); sessionStorage.setItem(LEVELKEY, hit.id); }catch(e){}
      patchScriptSrc();
      say("✅ تم التحقق. جاري فتح صلاحيات " + hit.label + "...");
      setTimeout(function(){
        location.hash = hit.go;
        if(typeof route === "function"){ route(); } else { location.reload(); }
      }, 400);
    }).catch(function(e){ say("⚠️ تعذر التحقق دلوقتي: " + (e && e.message ? e.message : e)); });
  }
  function patchScriptSrc(){
    if(window.__mgrSrc) return;
    try{
      var d = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, "src");
      if(!d || !d.set || !d.get) return;
      Object.defineProperty(HTMLScriptElement.prototype, "src", {
        configurable: true,
        enumerable: d.enumerable,
        get: function(){ return d.get.call(this); },
        set: function(v){
          var handled = false;
          try{
            var c = sessionStorage.getItem(CODEKEY);
            var u = String(v);
            if(c && u.indexOf("action=dash") >= 0){
              if(u.indexOf("code=") < 0){ u = u + "&code=" + encodeURIComponent(c); }
              /* سكربت جوجل بيرفض التحميل كـ <script> من الصفحة (onerror)،
                 لكن نفس الطلب بـ fetch بيرجع تمام. فبنجيبه بـ fetch وبننادي
                 الكولباك بنفسه، وشكل الطلب اللي app.js مستنيه ما بيتغيرش. */
              var m = /[?&]callback=([^&]+)/.exec(u);
              if(m && window.fetch){
                handled = true;
                var cb = decodeURIComponent(m[1]);
                fetch(u, {cache:"no-store"}).then(function(r){ return r.text(); }).then(function(t){
                  var val = null;
                  var mm = /^\s*[A-Za-z0-9_$.]+\s*\(([\s\S]*)\)\s*;?\s*$/.exec(t);
                  if(mm){ try{ val = JSON.parse(mm[1]); }catch(e){ val = null; } }
                  try{ if(typeof window[cb] === "function") window[cb](val); }catch(e){}
                }).catch(function(){
                  try{ if(typeof window[cb] === "function") window[cb](null); }catch(e){}
                });
              }
            }
            if(!handled){ d.set.call(this, u); return; }
          }catch(e){}
          if(!handled){ d.set.call(this, v); }
        }
      });
      window.__mgrSrc = true;
    }catch(e){}
  }
  patchScriptSrc();
  /* لو الصفحة فتحت على لوحة المدير قبل ما الملف ده يتحمّل، الطلب الأول بيروح
     من غير الكود. هنا بنعيد تشغيل الراوتر بعد ما الاعتراض بقى جاهز. */
  (function kick(){
    try{
      if(!sessionStorage.getItem(CODEKEY)) return;
      if(String(location.hash).indexOf("#/director") !== 0) return;
      setTimeout(function(){
        try{ window.dispatchEvent(new HashChangeEvent("hashchange")); }catch(e){}
      }, 500);
    }catch(e){}
  })();

  /* لوحة مسؤول تنسيق الإداريين: كل أقسام المنظومة (بيانات المدارس + النقل + تصور العمال + الفصول + عمال الأجر + حراس الأمن) */
  var EP = "https://script.google.com/macros/s/AKfycbwRR8-XRQgHnAsUb1vlLPW_Pj9qr7GoD_M-2WFpXbbZyITaouZ_ARN4O_XB3A28Q49LzA/exec";
  var SECS = [
    {id:"schools", label:"بيانات المدارس", mode:"coord",
     fields:[{k:"school",l:"المدرسة"},{k:"classes",l:"الفصول"},{k:"shortage",l:"العجز"},{k:"surplus",l:"الزيادة"}]},
    {id:"transfers", label:"النقل والندب",
     fields:[{k:"name",l:"الاسم"},{k:"job",l:"الوظيفة"},{k:"from",l:"من مدرسة"},{k:"to",l:"إلى مدرسة"},{k:"date",l:"التاريخ"},{k:"kind",l:"نقل/ندب"},{k:"notes",l:"ملاحظات"}]},
    {id:"workers", label:"تصور العمال",
     fields:[{k:"school",l:"المدرسة"},{k:"classes",l:"الفصول"},{k:"kg",l:"قاعات KG"},{k:"present",l:"الموجود"},{k:"security",l:"أمن"},{k:"needed",l:"المطلوب"},{k:"surplus",l:"الزيادة"},{k:"shortage",l:"العجز"}]},
    {id:"classes", label:"الفصول",
     fields:[{k:"school",l:"المدرسة"},{k:"supervisor",l:"الموجه"},{k:"stage",l:"المرحلة"},{k:"classes",l:"عدد الفصول"},{k:"halls",l:"القاعات"},{k:"workers",l:"العمال"},{k:"workersShortage",l:"عجز العمال"},{k:"workersSurplus",l:"زيادة العمال"},{k:"admins",l:"الإداريين"},{k:"shortage",l:"العجز"},{k:"surplus",l:"الزيادة"}]},
    {id:"daily", label:"عمال الأجر",
     fields:[{k:"name",l:"الاسم"},{k:"sheetNo",l:"رقم الكشف"},{k:"school",l:"المدرسة"},{k:"address",l:"محل السكن"},{k:"job",l:"الوظيفة"}]},
    {id:"guards", label:"حراس الأمن",
     fields:[{k:"school",l:"المدرسة"},{k:"guard",l:"اسم الحارس"},{k:"nid",l:"الرقم القومي"},{k:"amount",l:"المبلغ"},{k:"notes",l:"ملاحظات"},{k:"sheetNo",l:"رقم الشيت"}]},
    {id:"bulletin", label:"النشرة", view:"doc",
     fields:[{k:"name",l:"الاسم"},{k:"job",l:"الوظيفة"},{k:"from",l:"الجهة المنقول منها"},{k:"to",l:"الجهة المنقول إليها"},{k:"notes",l:"ملاحظات"}]},
    {id:"cancels", label:"الإلغاء والندب", src:"bulletin", filter:"الغاء|ندب",
     fields:[{k:"name",l:"الاسم"},{k:"job",l:"الوظيفة"},{k:"from",l:"من"},{k:"to",l:"إلى"},{k:"notes",l:"نوع الإجراء"}]},
    {id:"staff", label:"بيانات العاملين",
     fields:[{k:"name",l:"الاسم"},{k:"school",l:"المدرسة/الجهة"},{k:"job",l:"الوظيفة"},{k:"nid",l:"الرقم القومي"},{k:"phone",l:"التليفون"},{k:"stage",l:"المرحلة"},{k:"status",l:"الدرجة/الحالة"}]}
  ];
  var curSec = "schools";
  function sessPhone(){ try{ var s=JSON.parse(localStorage.getItem("session")||"{}"); return s.phone||""; }catch(e){ return ""; } }
  function sessLevel(){ try{ var s=JSON.parse(localStorage.getItem("session")||"{}"); return (s.staff||{}).level||""; }catch(e){ return ""; } }
  function apiGet(params){
    var p = {phone:sessPhone(), code:(sessionStorage.getItem(CODEKEY)||"")};
    for(var k in params){ if(params.hasOwnProperty(k)) p[k] = params[k]; }
    var q = Object.keys(p).map(function(k){ return k + "=" + encodeURIComponent(p[k]); }).join("&");
    return fetch(EP + "?" + q + "&callback=cb", {cache:"no-store"}).then(function(r){ return r.text(); }).then(function(t){
      var m = /^\s*[A-Za-z0-9_$.]+\s*\(([\s\S]*)\)\s*;?\s*$/.exec(t);
      return m ? JSON.parse(m[1]) : null;
    });
  }
  function secDef(id){ for(var i=0;i<SECS.length;i++){ if(SECS[i].id === id) return SECS[i]; } return SECS[0]; }
  function esc2(s){ return String(s==null?"":s).replace(/[&<>"]/g, function(c){ return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]; }); }
  function secList(sec, done){
    var d = secDef(sec);
    if(d.mode === "coord"){
      apiGet({action:"coordadm", do:"list"}).then(function(r){
        var rows = (r && r.ok ? (r.rows||[]) : []).filter(function(x){ return !x.deleted; })
          .map(function(x){ return {id:x.id, data:{school:x.school, classes:x.classes, shortage:x.shortage, surplus:x.surplus}}; });
        done(rows);
      });
    } else {
      var sid = d.src || sec;
      apiGet({action:"secadm", do:"list", sec:sid}).then(function(r){
        var rows = (r && r.ok ? (r.rows||[]) : []);
        if(d.filter){ var re = new RegExp(d.filter); rows = rows.filter(function(x){ var dd=x.data||{}; return re.test(String(dd.notes||"") + " " + String(dd.to||"")); }); }
        done(rows);
      });
    }
  }
  function secSave(sec, id, data, done){
    var d = secDef(sec);
    if(d.mode === "coord"){
      apiGet({action:"coordadm", do:"save", id:(id||""), school:data.school, classes:data.classes, shortage:data.shortage, surplus:data.surplus}).then(done);
    } else {
      apiGet({action:"secadm", do:"save", sec:(d.src||sec), id:(id||""), data:JSON.stringify(data)}).then(done);
    }
  }
  function secDel(sec, id, done){
    var d = secDef(sec);
    var act = (d.mode === "coord") ? "coordadm" : "secadm";
    apiGet({action:act, do:"del", sec:(d.src||sec), id:id}).then(done);
  }
  function secMove(sec, id, dir, done){
    var d = secDef(sec);
    var act = (d.mode === "coord") ? "coordadm" : "secadm";
    apiGet({action:act, do:"move", sec:(d.src||sec), id:id, dir:dir}).then(done);
  }
  function mountCoord(){
    if(sessLevel() !== "coord") return;
    if(String(location.hash).indexOf("#/admins") !== 0) return;
    if(document.getElementById("cadmin")) return;
    var host = document.getElementById("app") || document.querySelector(".wrap");
    if(!host) return;
    var box = document.createElement("div");
    box.className = "box"; box.id = "cadmin";
    box.style.cssText = "position:relative;z-index:5;max-width:1100px;margin:18px auto;background:#fff;border:1px solid #e6e0f2;border-radius:14px;padding:14px;box-shadow:0 2px 10px rgba(91,42,158,.08)";
    box.innerHTML = '<b>🔧 إدارة منظومة التنسيق</b>'
      + '<p class="muted">اختار القسم، وبعدها تقدر تضيف أو تعدّل أو تحذف أو ترتّب، وتحمّل نسخة Excel للقسم اللي انت واقف عليه. الحذف قابل للاسترجاع من السيرفر.</p>'
      + '<div id="csegs" style="display:flex;flex-wrap:wrap;gap:6px;margin:8px 0"></div>'
      + '<div id="cadminmsg" class="muted"></div>'
      + '<div style="overflow:auto;max-height:60vh"><table class="tbl"><thead id="chead"></thead><tbody id="cadminrows"></tbody></table></div>'
      + '<p><button class="btn" type="button" id="cadminadd">➕ إضافة سجل</button> <button class="btn" type="button" id="cadminexcel">⬇️ تحميل نسخة Excel</button> <span id="ccount" class="muted"></span></p>';
    host.appendChild(box);
    document.getElementById("csegs").innerHTML = SECS.map(function(s){
      return '<button class="btn" type="button" data-sec="' + s.id + '" style="' + (s.id === curSec ? "" : "opacity:.65") + '">' + s.label + '</button>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("#csegs button"), function(b){
      b.onclick = function(){ curSec = b.getAttribute("data-sec"); renderSecs(); loadSec(""); };
    });
    document.getElementById("cadminadd").onclick = function(){
      var d = secDef(curSec), data = {};
      for(var i=0;i<d.fields.length;i++){
        var f = d.fields[i];
        var v = prompt(f.l + ":");
        if(v === null) return;
        data[f.k] = v;
      }
      secSave(curSec, "", data, function(r){ loadSec(r && r.ok ? "تمت الإضافة." : "تعذر الحفظ."); });
    };
    document.getElementById("cadminexcel").onclick = function(){
      var d = secDef(curSec);
      secList(curSec, function(rows){
        var head = d.fields.map(function(f){ return '"' + f.l + '"'; }).join(",");
        var lines = [head].concat(rows.map(function(r){
          return d.fields.map(function(f){ return '"' + String(r.data[f.k]==null?"":r.data[f.k]).replace(/"/g,'""') + '"'; }).join(",");
        }));
        var blob = new Blob(["\ufeff" + lines.join("\r\n")], {type:"text/csv;charset=utf-8"});
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = d.label + ".csv";
        document.body.appendChild(a); a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        var m = document.getElementById("cadminmsg"); if(m) m.textContent = "تم تحميل " + rows.length + " سجل.";
      });
    };
    renderSecs();
    loadSec("");
  }
  function renderSecs(){
    Array.prototype.forEach.call(document.querySelectorAll("#csegs button"), function(b){
      b.style.opacity = (b.getAttribute("data-sec") === curSec) ? "1" : ".65";
    });
    var d = secDef(curSec);
    var head = document.getElementById("chead");
    if(head) head.innerHTML = "<tr>" + d.fields.map(function(f){ return "<th>" + f.l + "</th>"; }).join("") + "<th>أدوات</th></tr>";
  }
  function loadSec(msg){
    var tb = document.getElementById("cadminrows");
    if(!tb) return;
    var d = secDef(curSec);
    secList(curSec, function(rows){
      tb.innerHTML = rows.map(function(x){
        return "<tr>" + d.fields.map(function(f){ return "<td>" + esc2(x.data[f.k]) + "</td>"; }).join("")
          + '<td style="white-space:nowrap"><button class="btn" type="button" data-a="edit" data-id="' + esc2(x.id) + '">تعديل</button> '
          + '<button class="btn" type="button" data-a="up" data-id="' + esc2(x.id) + '">▲</button> '
          + '<button class="btn" type="button" data-a="down" data-id="' + esc2(x.id) + '">▼</button> '
          + '<button class="btn" type="button" data-a="del" data-id="' + esc2(x.id) + '">حذف</button></td></tr>';
      }).join("") || '<tr><td colspan="' + (d.fields.length+1) + '" class="muted">مفيش سجلات في القسم ده.</td></tr>';
      var m = document.getElementById("cadminmsg"); if(m && msg) m.textContent = msg;
      var c = document.getElementById("ccount"); if(c) c.textContent = "(" + rows.length + " سجل)";
      Array.prototype.forEach.call(tb.querySelectorAll("button"), function(b){
        b.onclick = function(){
          var id = b.getAttribute("data-id"), a = b.getAttribute("data-a");
          if(a === "edit"){
            var tds = b.parentNode.parentNode.querySelectorAll("td"), data = {};
            for(var i=0;i<d.fields.length;i++){
              var v = prompt(d.fields[i].l + ":", tds[i].textContent);
              if(v === null) return;
              data[d.fields[i].k] = v;
            }
            secSave(curSec, id, data, function(r){ loadSec(r && r.ok ? "تم التعديل." : "تعذر التعديل."); });
            return;
          }
          if(a === "up" || a === "down"){ secMove(curSec, id, a, function(r){ loadSec(r && r.ok ? "" : "مش ممكن يتحرك أكتر."); }); return; }
          if(a === "del"){ if(!confirm("حذف السجل؟ (ينفع يترجع من السيرفر)")) return; secDel(curSec, id, function(){ loadSec("تم الحذف."); }); }
        };
      });
    });
  }
  setInterval(mountCoord, 900);
  document.addEventListener("submit", function(ev){
    var f = ev.target;
    if(!f || f.id !== "jf") return;
    var selEl = document.getElementById("mgrrole");
    if(!selEl || !selEl.value || selEl.value.indexOf("s:") === 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    mgrLogin();
  }, true);
  setInterval(enhance, 700);
  if(document.readyState !== "loading") enhance();
})();
