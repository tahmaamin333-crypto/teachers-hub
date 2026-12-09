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

  /* لوحة مسؤول تنسيق الإداريين: إضافة/تعديل/حذف/تحريك/تصدير Excel — بتظهر في صفحة #/admins بس */
  var EP = "https://script.google.com/macros/s/AKfycbwRR8-XRQgHnAsUb1vlLPW_Pj9qr7GoD_M-2WFpXbbZyITaouZ_ARN4O_XB3A28Q49LzA/exec";
  var SEEDFLAG = "coord_seeded";
  function sessPhone(){ try{ var s=JSON.parse(localStorage.getItem("session")||"{}"); return s.phone||""; }catch(e){ return ""; } }
  function sessLevel(){ try{ var s=JSON.parse(localStorage.getItem("session")||"{}"); return (s.staff||{}).level||""; }catch(e){ return ""; } }
  function coordApi(params){
    var p = {action:"coordadm", phone:sessPhone(), code:(sessionStorage.getItem(CODEKEY)||"")};
    for(var k in params){ if(params.hasOwnProperty(k)) p[k] = params[k]; }
    var q = Object.keys(p).map(function(k){ return k + "=" + encodeURIComponent(p[k]); }).join("&");
    return fetch(EP + "?" + q + "&callback=cb", {cache:"no-store"}).then(function(r){ return r.text(); }).then(function(t){
      var m = /^\s*[A-Za-z0-9_$.]+\s*\(([\s\S]*)\)\s*;?\s*$/.exec(t);
      return m ? JSON.parse(m[1]) : null;
    });
  }
  function esc2(s){ return String(s==null?"":s).replace(/[&<>"]/g, function(c){ return ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]; }); }
  function mountCoord(){
    if(sessLevel() !== "coord") return;
    if(String(location.hash).indexOf("#/admins") !== 0) return;
    if(document.getElementById("cadmin")) return;
    var host = document.getElementById("app") || document.querySelector(".wrap");
    if(!host) return;
    var box = document.createElement("div");
    box.className = "box"; box.id = "cadmin";
    box.style.cssText = "position:relative;z-index:5;max-width:1100px;margin:18px auto;background:#fff;border:1px solid #e6e0f2;border-radius:14px;padding:14px;box-shadow:0 2px 10px rgba(91,42,158,.08)";
    box.innerHTML = '<b>🔧 إدارة بيانات التنسيق</b>'
      + '<p class="muted">تعديل وإضافة وحذف وترتيب سجلات المدارس، وتحميل نسخة Excel. الحذف قابل للاسترجاع.</p>'
      + '<div id="cadminmsg" class="muted"></div>'
      + '<div style="overflow:auto"><table class="tbl"><thead><tr><th>المدرسة</th><th>الفصول</th><th>العجز</th><th>الزيادة</th><th>أدوات</th></tr></thead><tbody id="cadminrows"></tbody></table></div>'
      + '<p><button class="btn" type="button" id="cadminadd">➕ إضافة سجل</button> <button class="btn" type="button" id="cadminexcel">⬇️ تحميل نسخة Excel</button></p>';
    host.appendChild(box);
    document.getElementById("cadminadd").onclick = function(){
      var school = prompt("اسم المدرسة:"); if(!school) return;
      var classes = prompt("عدد الفصول:", "0"), shortage = prompt("العجز:", "0"), surplus = prompt("الزيادة:", "0");
      coordApi({do:"save", school:school, classes:classes, shortage:shortage, surplus:surplus}).then(function(r){ loadCoord(r && r.ok ? "تمت الإضافة." : "تعذر الحفظ."); });
    };
    document.getElementById("cadminexcel").onclick = function(){
      var m = document.getElementById("cadminmsg");
      coordApi({do:"csv"}).then(function(r){
        if(!r || !r.ok || !r.csv){ if(m) m.textContent = "تعذر تجهيز الملف."; return; }
        var blob = new Blob([r.csv], {type:"text/csv;charset=utf-8"});
        var a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "تنسيق-الاداريين.csv";
        document.body.appendChild(a); a.click();
        setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
        if(m) m.textContent = "تم تحميل النسخة.";
      });
    };
    loadCoord("");
  }
  function seedCoord(rows){
    if(rows.length) return;
    try{ if(sessionStorage.getItem(SEEDFLAG)) return; }catch(e){}
    fetch("coordination.json?v=" + Date.now()).then(function(r){ return r.json(); }).then(function(all){
      if(!Array.isArray(all) || !all.length) return;
      var items = all.map(function(x){ return {school:String(x.school||""), classes:(x.classes==null?"":x.classes), shortage:(x.shortage==null?"":x.shortage), surplus:(x.surplus==null?"":x.surplus)}; }).filter(function(x){ return x.school; });
      if(!items.length) return;
      try{ sessionStorage.setItem(SEEDFLAG, "1"); }catch(e){}
      var m = document.getElementById("cadminmsg");
      if(m) m.textContent = "بنجهّز البيانات من ملف الموقع... (" + items.length + " مدرسة)";
      var i = 0;
      function step(){
        if(i >= items.length){ loadCoord("تم تجهيز البيانات من ملف الموقع."); return; }
        var batch = items.slice(i, i + 6);
        i += 6;
        Promise.all(batch.map(function(it){ return coordApi({do:"save", school:it.school, classes:it.classes, shortage:it.shortage, surplus:it.surplus}); }))
          .then(step).catch(step);
      }
      step();
    }).catch(function(){});
  }
  function loadCoord(msg){
    var tb = document.getElementById("cadminrows");
    if(!tb) return;
    coordApi({do:"list"}).then(function(r){
      var m = document.getElementById("cadminmsg");
      if(!r || !r.ok){ if(m) m.textContent = "تعذر تحميل البيانات."; return; }
      var rows = r.rows || [];
      tb.innerHTML = rows.map(function(x){
        return '<tr style="' + (x.deleted ? "opacity:.45" : "") + '"><td>' + esc2(x.school) + '</td><td>' + esc2(x.classes) + '</td><td>' + esc2(x.shortage) + '</td><td>' + esc2(x.surplus) + '</td><td style="white-space:nowrap">'
          + '<button class="btn" type="button" data-a="edit" data-id="' + esc2(x.id) + '">تعديل</button> '
          + '<button class="btn" type="button" data-a="up" data-id="' + esc2(x.id) + '">▲</button> '
          + '<button class="btn" type="button" data-a="down" data-id="' + esc2(x.id) + '">▼</button> '
          + '<button class="btn" type="button" data-a="' + (x.deleted ? "restore" : "del") + '" data-id="' + esc2(x.id) + '">' + (x.deleted ? "استرجاع" : "حذف") + '</button>'
          + '</td></tr>';
      }).join("") || '<tr><td colspan="5" class="muted">مفيش سجلات لسه. استخدم «إضافة سجل».</td></tr>';
      if(m && msg) m.textContent = msg;
      Array.prototype.forEach.call(tb.querySelectorAll("button"), function(b){
        b.onclick = function(){
          var id = b.getAttribute("data-id"), a = b.getAttribute("data-a");
          if(a === "edit"){
            var tr = b.parentNode.parentNode, tds = tr.querySelectorAll("td");
            var school = prompt("اسم المدرسة:", tds[0].textContent);
            if(school === null) return;
            var classes = prompt("عدد الفصول:", tds[1].textContent);
            var shortage = prompt("العجز:", tds[2].textContent);
            var surplus = prompt("الزيادة:", tds[3].textContent);
            coordApi({do:"save", id:id, school:school, classes:classes, shortage:shortage, surplus:surplus}).then(function(r2){ loadCoord(r2 && r2.ok ? "تم التعديل." : "تعذر التعديل."); });
            return;
          }
          if(a === "up" || a === "down"){ coordApi({do:"move", id:id, dir:a}).then(function(r3){ loadCoord(r3 && r3.ok ? "" : "مش ممكن يتحرك أكتر."); }); return; }
          if(a === "del"){ if(!confirm("حذف السجل؟ (ينفع ترجعه بعدين)")) return; coordApi({do:"del", id:id}).then(function(){ loadCoord("تم الحذف."); }); return; }
          if(a === "restore"){ coordApi({do:"restore", id:id}).then(function(){ loadCoord("تم الاسترجاع."); }); return; }
        };
      });
      if(!rows.length) seedCoord(rows);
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
