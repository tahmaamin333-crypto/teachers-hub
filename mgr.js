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
      var v = this.value, b = document.getElementById("mgrbox");
      b.style.display = v ? "" : "none";
      var hint = document.getElementById("mgrhint"), r = roleById(v);
      if(hint) hint.textContent = r ? ("(آخر ٣ أرقام " + r.hint + ")") : "";
      if(!v){ document.getElementById("jmgrphone").value = ""; document.getElementById("jmgrk").value = ""; }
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

  document.addEventListener("submit", function(ev){
    var f = ev.target;
    if(!f || f.id !== "jf") return;
    var selEl = document.getElementById("mgrrole");
    if(!selEl || !selEl.value) return;
    ev.preventDefault();
    ev.stopPropagation();
    if(ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    mgrLogin();
  }, true);
  setInterval(enhance, 700);
  if(document.readyState !== "loading") enhance();
})();
