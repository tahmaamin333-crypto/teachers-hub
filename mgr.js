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


  /* بيانات المدارس المجمعة للزائر العادي (بدون أي بيانات شخصية) */
  function pubSchoolsLoad(){
    try{
      if(String(location.hash).indexOf('#/admins') !== 0) return;
      if(document.getElementById("pubschools")) return;
      var el = null, all = document.querySelectorAll("p,div,section,li");
      for(var i=0;i<all.length;i++){
        var t = (all[i].textContent || "").trim();
        if(t.indexOf("ستُعرض هنا أعداد الفصول") === 0 && all[i].children.length === 0){ el = all[i]; break; }
      }
      if(!el) return;
      var box = document.createElement("div");
      box.id = "pubschools";
      box.innerHTML = '<div style="padding:10px;color:#555">جاري تحميل بيانات المدارس…</div>';
      el.parentNode.insertBefore(box, el.nextSibling);
      fetch(EP + "?action=pubschools&callback=cb", {cache:"no-store"}).then(function(r){ return r.text(); }).then(function(t){
        var m = /^\s*[A-Za-z0-9_$.]+\s*\(([\s\S]*)\)\s*;?\s*$/.exec(t);
        var j = null;
        try{ j = m ? JSON.parse(m[1]) : null; }catch(e){ j = null; }
        if(!j || !j.ok || !j.rows || !j.rows.length){
          box.innerHTML = '<div style="padding:10px;color:#a00">تعذر تحميل البيانات دلوقتي. جرّب تحديث الصفحة.</div>';
          return;
        }
        var h = '<div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:14px">'
          + '<thead><tr><th style="padding:6px;border-bottom:1px solid #ddd">المدرسة</th>'
          + '<th style="padding:6px;border-bottom:1px solid #ddd">الفصول</th>'
          + '<th style="padding:6px;border-bottom:1px solid #ddd">العجز</th>'
          + '<th style="padding:6px;border-bottom:1px solid #ddd">الزيادة</th></tr></thead><tbody>';
        for(var k=0;k<j.rows.length;k++){
          var r = j.rows[k];
          h += '<tr><td style="padding:6px;border-bottom:1px solid #eee">' + esc2(r.school) + '</td>'
            + '<td style="padding:6px;border-bottom:1px solid #eee">' + esc2(r.classes) + '</td>'
            + '<td style="padding:6px;border-bottom:1px solid #eee">' + esc2(r.shortage) + '</td>'
            + '<td style="padding:6px;border-bottom:1px solid #eee">' + esc2(r.surplus) + '</td></tr>';
        }
        box.innerHTML = h + '</tbody></table></div><div style="font-size:12px;color:#666;padding:8px 4px">'
          + j.rows.length + ' مدرسة — أعداد مجمعة فقط، بدون أي بيانات شخصية.</div>';
      }).catch(function(){
        box.innerHTML = '<div style="padding:10px;color:#a00">تعذر تحميل البيانات دلوقتي. جرّب تحديث الصفحة.</div>';
      });
    }catch(e){}
  }
  function pubSchoolsWatch(){
    var tries = 0;
    function tick(){ pubSchoolsLoad(); if(++tries < 12 && !document.getElementById("pubschools")) setTimeout(tick, 500); }
    tick();
  }
  window.addEventListener("hashchange", function(){ setTimeout(pubSchoolsLoad, 400); setTimeout(pubSchoolsLoad, 1500); });
  if(document.readyState === "loading"){ document.addEventListener("DOMContentLoaded", pubSchoolsWatch); } else { pubSchoolsWatch(); }

  /* ===== XLSX-BEGIN: كاتب ملفات Excel بسيط جوه المتصفح (ZIP مخزّن بدون ضغط) ===== */
  var CRC_TBL = null;
  function crcTbl_(){
    if(CRC_TBL) return CRC_TBL;
    var t = new Uint32Array(256);
    for(var n=0;n<256;n++){
      var c = n;
      for(var k=0;k<8;k++){ c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); }
      t[n] = c >>> 0;
    }
    CRC_TBL = t; return t;
  }
  function crc32_(u8){
    var t = crcTbl_(), c = 0xFFFFFFFF;
    for(var i=0;i<u8.length;i++){ c = t[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); }
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function utf8_(str){
    if(window.TextEncoder) return new TextEncoder().encode(str);
    var s = unescape(encodeURIComponent(str)), a = new Uint8Array(s.length);
    for(var i=0;i<s.length;i++) a[i] = s.charCodeAt(i);
    return a;
  }
  function zipStore_(files){
    var parts = [], central = [], offset = 0, i;
    function u16(v){ return [v & 255, (v >> 8) & 255]; }
    function u32(v){ return [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255]; }
    var dosTime = 0, dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
    for(i=0;i<files.length;i++){
      var name = utf8_(files[i].name), data = files[i].data, crc = crc32_(data);
      var lh = [].concat([0x50,0x4b,0x03,0x04], u16(20), u16(0), u16(0), u16(dosTime), u16(dosDate),
        u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(lh), name, data);
      central.push({name:name, crc:crc, size:data.length, off:offset});
      offset += lh.length + name.length + data.length;
    }
    var cdStart = offset, cd = [];
    for(i=0;i<central.length;i++){
      var c = central[i];
      var ch = [].concat([0x50,0x4b,0x01,0x02], u16(20), u16(20), u16(0), u16(0), u16(dosTime), u16(dosDate),
        u32(c.crc), u32(c.size), u32(c.size), u16(c.name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.off));
      cd.push(new Uint8Array(ch), c.name);
      cdStart += ch.length + c.name.length;
    }
    var eocd = new Uint8Array([].concat([0x50,0x4b,0x05,0x06], u16(0), u16(0),
      u16(central.length), u16(central.length), u32(cdStart - offset), u32(offset), u16(0)));
    return new Blob(parts.concat(cd, [eocd]), {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
  function xmlEsc_(s){
    return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
      .replace(/"/g,"&quot;").replace(/'/g,"&apos;").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,"");
  }
  function colName_(n){
    var s = "";
    n = n + 1;
    while(n > 0){ var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function sheetXml_(head, rows){
    var out = [], rn = 1;
    function rowXml(cells, style, r){
      var x = '<row r="' + r + '">';
      for(var j=0;j<cells.length;j++){
        x += '<c r="' + colName_(j) + r + '" t="inlineStr"' + (style ? ' s="1"' : '') + '><is><t xml:space="preserve">'
          + xmlEsc_(cells[j]) + "</t></is></c>";
      }
      return x + "</row>";
    }
    if(head && head.length){ out.push(rowXml(head, true, rn)); rn++; }
    for(var i=0;i<rows.length;i++){ out.push(rowXml(rows[i], false, rn)); rn++; }
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<sheetViews><sheetView rightToLeft="1" tabSelected="1" workbookViewId="0"/></sheetViews>'
      + '<sheetFormatPr defaultRowHeight="16"/><sheetData>' + out.join("") + '</sheetData></worksheet>';
  }
  function xlsxBlob_(sheetName, head, rows){
    var safe = String(sheetName || "بيانات").replace(/[\[\]\*\?\/\\:]/g, " ").slice(0, 31) || "بيانات";
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '</Types>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '</Relationships>';
    var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
      + 'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<sheets><sheet name="' + xmlEsc_(safe) + '" sheetId="1" r:id="rId1"/></sheets></workbook>';
    var wbr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>';
    var st = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
      + '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
      + '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>'
      + '<borders count="1"><border/></borders>'
      + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
      + '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
      + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>'
      + '</styleSheet>';
    return zipStore_([
      {name:"[Content_Types].xml", data:utf8_(ct)},
      {name:"_rels/.rels", data:utf8_(rels)},
      {name:"xl/workbook.xml", data:utf8_(wb)},
      {name:"xl/_rels/workbook.xml.rels", data:utf8_(wbr)},
      {name:"xl/styles.xml", data:utf8_(st)},
      {name:"xl/worksheets/sheet1.xml", data:utf8_(sheetXml_(head, rows))}
    ]);
  }
  function saveXlsx(name, sheetName, head, rows){
    var blob = xlsxBlob_(sheetName, head, rows);
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ try{ URL.revokeObjectURL(a.href); a.remove(); }catch(e){} }, 60000);
    return blob.size;
  }
  /* ===== XLSX-END ===== */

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
      + '<p><button class="btn" type="button" id="cadminadd">➕ إضافة سجل</button> <button class="btn" type="button" id="cadminexcel">⬇️ تحميل نسخة Excel</button> <button class="btn" type="button" id="cadminbull">🖨️ استخراج النشرة</button> <button class="btn" type="button" id="cadminprint">🖨️ طباعة الحركات (نسختين في ورقة)</button> <button class="btn" type="button" id="cadminword">📄 تحميل Word</button> <span id="ccount" class="muted"></span></p>';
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
      var m0 = document.getElementById("cadminmsg"); if(m0) m0.textContent = "جاري تجهيز الملف من آخر بيانات...";
      secList(curSec, function(list){ SECCACHE[curSec] = list; xlsxSaveNow(d, list); });
    };
    document.getElementById("cadminbull").onclick = function(){
      var m0 = document.getElementById("cadminmsg"); if(m0) m0.textContent = "جاري تجهيز النشرة...";
      secList("bulletin", function(rows){
        tnOpen_(tnBullPages_(rows), "استخراج النشرة", function(){
          var blob = docxBlob_(tnDocxBodyBull_(rows));
          tnSaveDocx_("نشرة-تنسيق-الاداريين-" + new Date().toISOString().slice(0,10) + ".docx", blob);
        });
        if(m0) m0.textContent = "النشرة جاهزة للمعاينة والطباعة، وتقدر تنزّل Word قبل الطباعة (" + rows.length + " سجل).";
      });
    };
    document.getElementById("cadminprint").onclick = function(){
      var m0 = document.getElementById("cadminmsg"); if(m0) m0.textContent = "جاري تجهيز الحركات...";
      secList("transfers", function(rows){
        tnOpen_(tnMovePages_(rows, true), "طباعة الحركات — نسختين في ورقة", function(){
          var blob = docxBlob_(tnDocxBody_(rows, true));
          tnSaveDocx_("حركات-النقل-" + new Date().toISOString().slice(0,10) + ".docx", blob);
        });
        if(m0) m0.textContent = "الحركات جاهزة: كل حركة في ورقة، والورقة فيها نسختين (" + rows.length + " حركة).";
      });
    };
    document.getElementById("cadminword").onclick = function(){
      var m0 = document.getElementById("cadminmsg"); if(m0) m0.textContent = "جاري تجهيز ملف Word...";
      var isBull = (curSec === "bulletin");
      secList(isBull ? "bulletin" : "transfers", function(rows){
        try{
          var blob = docxBlob_(isBull ? tnDocxBodyBull_(rows) : tnDocxBody_(rows, true));
          var nm = (isBull ? "نشرة-تنسيق-الاداريين-" : "حركات-النقل-") + new Date().toISOString().slice(0,10) + ".docx";
          tnSaveDocx_(nm, blob);
          if(m0) m0.textContent = "تم تنزيل " + nm + " (" + rows.length + " سجل). الملف بيتفتح في Word ويتعدل عادي.";
        }catch(e){
          if(m0) m0.textContent = "تعذر إنشاء ملف Word: " + (e && e.message ? e.message : e);
        }
      });
    };
    renderSecs();
    loadSec("");
  }
  /* ===== استخراج النشرة + التوقيعات + طباعة الحركات + ملف Word ===== */
  var TN_TITLE = ["تنسيق الإداريين", "مدير الشؤون العاملين"];
  var TN_ORG = "إدارة العياط التعليمية";
  /* التوقيعات: ترتيب من اليمين للشمال زي ما أمين طلبه */
  var TN_SIG = [
    ["تنسيق الإداريين"],
    ["الموجه المالي الأول"],
    ["شؤون العاملين"],
    ["مدير الشؤون القانونية"],
    ["مدير المالية والإدارية"]
  ];
  var TN_APPROVE = ["يعتمد", "مدير عام الإدارة"];
  function tnCss_(){
    if(document.getElementById("tncss")) return;
    var s = document.createElement("style");
    s.id = "tncss";
    s.textContent = [
      "#tnprint{display:none;position:fixed;inset:0;z-index:9999;background:#e9e9ef;overflow:auto;padding:0 0 30px}",
      "#tnprint .tnbar{position:sticky;top:0;background:#5b2a9e;color:#fff;padding:10px 14px;display:flex;gap:10px;align-items:center;justify-content:space-between;font-family:inherit}",
      "#tnprint .tnbar button{border:0;border-radius:8px;padding:8px 14px;font-family:inherit;font-weight:700;cursor:pointer;background:#fff;color:#5b2a9e}",
      "#tnprint .tnpages{padding:14px}",
      ".tnpage{background:#fff;width:210mm;min-height:297mm;margin:0 auto 14px;padding:6mm;box-shadow:0 2px 10px rgba(0,0,0,.2);box-sizing:border-box;font-family:'Noto Naskh Arabic','Traditional Arabic',Arial,serif;color:#111;line-height:1.3;page-break-after:always}",
      ".tncopy{height:139mm;overflow:hidden;display:flex;flex-direction:column;padding-bottom:4mm;box-sizing:border-box}",
      ".tncut{border-top:2px dashed #999;text-align:center;color:#777;font-size:11px;margin:2mm 0;padding-top:1mm}",
      ".tnorg{font-size:11pt;color:#444}",
      ".tntitle{font-size:17pt;font-weight:700;margin-top:1mm}",
      ".tnsub{font-size:13pt;font-weight:700;margin-bottom:0.5mm}",
      ".tndate{font-size:11pt;color:#555;margin-bottom:3mm}",
      ".tnhead{text-align:center;border-bottom:2px solid #5b2a9e;padding-bottom:1.5mm;margin-bottom:2mm}",
      ".tnmove{width:100%;border-collapse:collapse;font-size:11.5pt}",
      ".tnmove th,.tnmove td{border:1px solid #555;padding:1.1mm 2mm;text-align:right;vertical-align:top}",
      ".tnmove th{background:#f2eefb;width:26mm;font-weight:700}",
      ".tnbull{width:100%;border-collapse:collapse;font-size:11pt;margin-bottom:3mm}",
      ".tnbull th,.tnbull td{border:1px solid #555;padding:1.6mm;text-align:right}",
      ".tnbull th{background:#f2eefb;font-weight:700}",
      ".tnsentence{text-align:center;font-weight:700;font-size:10pt;padding:2mm 1mm!important;background:#faf8fe}",
      ".tnsigcell{padding:0!important}",
      ".sigwrap{width:100%;padding:3mm 2mm 4mm}",
      ".sigrow{display:flex;justify-content:space-between;gap:4mm}",
      ".sigitem{flex:1 1 0;text-align:center}",
      ".signame{font-weight:700;font-size:8.5pt;line-height:1.3;min-height:9mm}",
      ".tnapprove{display:block;font-weight:700;font-size:8.5pt}",
      ".sigline{border-bottom:1.2px solid #222;height:13mm;margin:0 1mm}",
      ".sigbottom{display:flex;justify-content:space-between;align-items:flex-end;gap:6mm;margin-top:2mm}",
      ".sigleft{flex:0 0 50mm;text-align:center}",
      ".stamparea{flex:0 0 44mm;height:24mm;border:1px dashed #c9c9d4;color:#a9a9b4;font-size:7.5pt;display:flex;align-items:center;justify-content:center;border-radius:2mm}",
      "@media print{body.tnpr>*{display:none!important}body.tnpr #tnprint{display:block!important;position:static;background:#fff;padding:0}",
      "body.tnpr #tnprint .tnbar{display:none!important}body.tnpr .tnpages{padding:0}",
      "body.tnpr .tnpage{box-shadow:none;margin:0;width:auto;min-height:auto;padding:10mm}",
      "body.tnpr .tncut{page-break-inside:avoid}",
      "body.tnpr .stamparea{border:0!important;color:transparent!important}} "
    ].join("\n");
    document.head.appendChild(s);
  }
  function tnEsc_(s){ return esc2(s == null ? "" : s); }
  function tnHead_(sub){
    return '<div class="tnhead"><div class="tnorg">' + tnEsc_(TN_ORG) + "</div>"
      + '<div class="tntitle">' + tnEsc_(TN_TITLE[0]) + "</div>"
      + '<div class="tnsub">' + tnEsc_(TN_TITLE[1]) + "</div>"
      + (sub ? '<div class="tndate">' + tnEsc_(sub) + "</div>" : "") + "</div>";
  }
  function tnSig_(){
    var items = TN_SIG.map(function(row){
      return '<div class="sigitem"><div class="signame">' + tnEsc_(row[0]) + '</div><div class="sigline"></div></div>';
    }).join("");
    var left = '<div class="sigleft"><div class="signame">' + tnEsc_(TN_APPROVE[0])
      + '<span class="tnapprove">' + tnEsc_(TN_APPROVE[1]) + '</span></div><div class="sigline"></div></div>';
    return '<div class="sigwrap"><div class="sigrow">' + items + "</div>"
      + '<div class="sigbottom"><div class="stamparea">مكان ختم الشعار</div>' + left + "</div></div>";
  }
  function tnMoveTable_(d){
    var g = [["الاسم", d.name, "الوظيفة", d.job], ["من مدرسة", d.from, "إلى مدرسة", d.to],
      ["التاريخ", d.date, "نوع الإجراء", d.kind]];
    var h = '<table class="tnmove"><tbody>' + g.map(function(r){
      return "<tr><th>" + tnEsc_(r[0]) + "</th><td>" + tnEsc_(r[1]) + "</td><th>" + tnEsc_(r[2]) + "</th><td>" + tnEsc_(r[3]) + "</td></tr>";
    }).join("") + '<tr><th>ملاحظات</th><td colspan="3">' + tnEsc_(d.notes) + "</td></tr></tbody></table>";
    return h;
  }
  var TN_SENTENCE = "ويتم تنفيذ هذه النشرة بعد موافقة اللجنة";
  function tnBullTable_(rows, noSig){
    var head = ["م", "الاسم", "الوظيفة", "الجهة المنقول منها", "الجهة المنقول إليها", "ملاحظات"];
    var body = rows.map(function(x, i){
      var d = x.data || x;
      return "<tr><td>" + (i + 1) + "</td><td>" + tnEsc_(d.name) + "</td><td>" + tnEsc_(d.job) + "</td><td>"
        + tnEsc_(d.from) + "</td><td>" + tnEsc_(d.to) + "</td><td>" + tnEsc_(d.notes) + "</td></tr>";
    }).join("");
    var tail = noSig ? "" :
      '<tr><td colspan="6" class="tnsentence">' + tnEsc_(TN_SENTENCE) + "</td></tr>"
      + '<tr><td colspan="6" class="tnsigcell">' + tnSig_() + "</td></tr>";
    return '<table class="tnbull"><thead><tr>' + head.map(function(h){ return "<th>" + h + "</th>"; }).join("")
      + "</tr></thead><tbody>" + (body || '<tr><td colspan="6">لا توجد بيانات في النشرة.</td></tr>') + tail + "</tbody></table>";
  }
  function tnToday_(){
    try{ return "تاريخ الاستخراج: " + new Date().toLocaleDateString("ar-EG"); }catch(e){ return ""; }
  }
  function tnOpen_(html, title, onWord){
    tnCss_();
    var ov = document.getElementById("tnprint");
    if(!ov){ ov = document.createElement("div"); ov.id = "tnprint"; document.body.appendChild(ov); }
    ov.innerHTML = '<div class="tnbar"><b>' + tnEsc_(title) + "</b><span>"
      + (onWord ? '<button type="button" id="tnword">📄 تحميل Word</button> ' : "")
      + '<button type="button" id="tnpr">🖨️ طباعة</button> <button type="button" id="tncl">✖ إغلاق</button></span></div>'
      + '<div class="tnpages">' + html + "</div>";
    ov.style.display = "block";
    if(onWord && document.getElementById("tnword")){ document.getElementById("tnword").onclick = function(){ try{ onWord(); }catch(e){} }; }
    document.getElementById("tnpr").onclick = function(){
      document.body.classList.add("tnpr");
      setTimeout(function(){ try{ window.print(); }catch(e){} setTimeout(function(){ document.body.classList.remove("tnpr"); }, 800); }, 60);
    };
    document.getElementById("tncl").onclick = function(){ ov.style.display = "none"; ov.innerHTML = ""; };
  }
  function tnMovePages_(rows, copies){
    if(!rows.length) return '<div class="tnpage"><div class="tncopy">' + tnHead_(tnToday_()) + '<p>لا توجد حركات مسجّلة.</p></div></div>';
    return rows.map(function(x){
      var one = '<div class="tncopy">' + tnHead_(tnToday_()) + tnMoveTable_(x.data || x) + tnSig_() + "</div>";
      return '<div class="tnpage">' + one + (copies ? '<div class="tncut">— — — — — — — — قص هنا — — — — — — — —</div>' + one : "") + "</div>";
    }).join("");
  }
  function tnBullPages_(rows){
    var chunk = 6, out = [], i;
    function copy(part){
      return '<div class="tncopy">' + tnHead_(tnToday_()) + tnBullTable_(part) + "</div>";
    }
    if(!rows.length) rows = [];
    if(!rows.length){
      out.push('<div class="tnpage">' + copy([]) + '<div class="tncut">— — — — — — — — قص هنا — — — — — — — —</div>' + copy([]) + "</div>");
      return out.join("");
    }
    for(i=0;i<rows.length;i+=chunk){
      var part = rows.slice(i, i + chunk);
      out.push('<div class="tnpage">' + copy(part) + '<div class="tncut">— — — — — — — — قص هنا — — — — — — — —</div>' + copy(part) + "</div>");
    }
    return out.join("");
  }
  /* --- كاتب ملفات Word (docx) جوه المتصفح --- */
  function wRun_(t, o){
    o = o || {};
    return '<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'
      + (o.b ? "<w:b/>" : "") + (o.sz ? '<w:sz w:val="' + o.sz + '"/><w:szCs w:val="' + o.sz + '"/>' : "")
      + '<w:rtl/></w:rPr><w:t xml:space="preserve">' + xmlEsc_(t == null ? "" : t) + "</w:t></w:r>";
  }
  function wPara_(t, o){
    o = o || {};
    return "<w:p><w:pPr>" + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '<w:jc w:val="right"/>') + "<w:bidi/>"
      + (o.after != null ? '<w:spacing w:after="' + o.after + '"/>' : "") + (o.keep ? "<w:keepNext/>" : "") + "</w:pPr>"
      + (t ? wRun_(t, o) : "") + "</w:p>";
  }
  function wTable_(rows, o){
    o = o || {};
    var w = o.w || 4700;
    var b = '<w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/>'
      + '<w:tblBorders><w:top w:val="single" w:sz="6"/><w:left w:val="single" w:sz="6"/><w:bottom w:val="single" w:sz="6"/>'
      + '<w:right w:val="single" w:sz="6"/><w:insideH w:val="single" w:sz="6"/><w:insideV w:val="single" w:sz="6"/></w:tblBorders>'
      + '<w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr>';
    var grid = "<w:tblGrid>" + rows[0].map(function(){ return '<w:gridCol w:w="' + w + '"/>'; }).join("") + "</w:tblGrid>";
    var body = rows.map(function(r){
      return "<w:tr>" + r.map(function(c){
        return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/></w:tcPr>' + (c ? wPara_(c, o.h && r === rows[0] ? {b:true} : {}) : wPara_("")) + "</w:tc>";
      }).join("") + "</w:tr>";
    }).join("");
    return "<w:tbl>" + b + grid + body + "</w:tbl>";
  }
  function wParaB_(t, o){
    o = o || {};
    return "<w:p><w:pPr>" + (o.align ? '<w:jc w:val="' + o.align + '"/>' : '<w:jc w:val="center"/>') + "<w:bidi/>"
      + '<w:pBdr><w:bottom w:val="single" w:sz="8" w:space="1" w:color="222222"/></w:pBdr>'
      + (o.after != null ? '<w:spacing w:after="' + o.after + '"/>' : "") + "</w:pPr></w:p>";
  }
  function wNoBorders_(){
    return '<w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/>'
      + '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/>'
      + '<w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>'
      + '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>';
  }
  function wSigTable_(){
    var n = TN_SIG.length, cw = Math.floor(9600 / n);
    var cells = TN_SIG.map(function(r){
      return '<w:tc><w:tcPr><w:tcW w:w="' + cw + '" w:type="dxa"/></w:tcPr>'
        + wPara_(r[0], {align:"center", b:true, sz:18}) + wPara_("") + wPara_("") + wParaB_("") + "</w:tc>";
    }).join("");
    var top = "<w:tbl>" + wNoBorders_() + "<w:tblGrid>"
      + TN_SIG.map(function(){ return '<w:gridCol w:w="' + cw + '"/>'; }).join("") + "</w:tblGrid><w:tr>" + cells + "</w:tr></w:tbl>";
    var bottom = "<w:tbl>" + wNoBorders_()
      + '<w:tblGrid><w:gridCol w:w="4800"/><w:gridCol w:w="4800"/></w:tblGrid><w:tr>'
      + '<w:tc><w:tcPr><w:tcW w:w="4800" w:type="dxa"/></w:tcPr>' + wPara_("") + wPara_("") + wPara_("") + wPara_("") + "</w:tc>"
      + '<w:tc><w:tcPr><w:tcW w:w="4800" w:type="dxa"/></w:tcPr>'
      + wPara_(TN_APPROVE[0], {align:"center", b:true, sz:18})
      + wPara_(TN_APPROVE[1], {align:"center", b:true, sz:18})
      + wPara_("") + wParaB_("") + "</w:tc></w:tr></w:tbl>";
    return top + wPara_("") + bottom;
  }
  function docxBlob_(bodyXml){
    var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
      + "</Types>";
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
      + "</Relationships>";
    var drels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + "</Relationships>";
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
      + '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:rtl/></w:rPr></w:rPrDefault></w:docDefaults>'
      + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
      + bodyXml
      + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
      + '<w:pgMar w:top="340" w:right="340" w:bottom="340" w:left="340" w:header="0" w:footer="0" w:gutter="0"/>'
      + "</w:sectPr></w:body></w:document>";
    return zipStore_([
      {name:"[Content_Types].xml", data:utf8_(ct)},
      {name:"_rels/.rels", data:utf8_(rels)},
      {name:"word/_rels/document.xml.rels", data:utf8_(drels)},
      {name:"word/styles.xml", data:utf8_(styles)},
      {name:"word/document.xml", data:utf8_(doc)}
    ]);
  }
  function tnDocxBody_(rows, copies){
    var out = [], i, j;
    for(i=0;i<rows.length;i++){
      var d = rows[i].data || rows[i];
      for(j=0;j<(copies?2:1);j++){
        if(j === 1) out.push(wPara_("✂ - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -", {align:"center", sz:18}));
        out.push(wPara_(TN_ORG, {align:"center", sz:20}));
        out.push(wPara_(TN_TITLE[0], {align:"center", b:true, sz:32}));
        out.push(wPara_(TN_TITLE[1], {align:"center", b:true, sz:26}));
        out.push(wPara_(tnToday_(), {align:"center", sz:18}));
        out.push(wTable_([["الاسم", d.name || ""], ["الوظيفة", d.job || ""], ["من مدرسة", d.from || ""],
          ["إلى مدرسة", d.to || ""], ["التاريخ", d.date || ""], ["نوع الإجراء", d.kind || ""], ["ملاحظات", d.notes || ""]]));
        out.push(wPara_(""));
        out.push(wSigTable_());
        if(!(copies && j === 1)) out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
      }
    }
    return out.join("");
  }
  function wSpacer_(mm){
    return '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="' + Math.round(mm * 56.7) + '" w:lineRule="exact"/>'
      + '<w:rPr><w:sz w:val="4"/></w:rPr></w:pPr></w:p>';
  }
  function wBullTable_(rows){
    var head = rows[0], body = rows.slice(1);
    var n = head.length, cw = Math.floor(9600 / n);
    function cell(text, span, o){
      return '<w:tc><w:tcPr><w:tcW w:w="' + (cw * (span || 1)) + '" w:type="dxa"/>'
        + (span && span > 1 ? '<w:gridSpan w:val="' + span + '"/>' : "")
        + (o && o.shade ? '<w:shd w:val="clear" w:fill="F2EEFB"/>' : "") + "</w:tcPr>"
        + wPara_(text, o || {}) + "</w:tc>";
    }
    var tblPr = '<w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/>'
      + '<w:tblBorders><w:top w:val="single" w:sz="6"/><w:left w:val="single" w:sz="6"/><w:bottom w:val="single" w:sz="6"/>'
      + '<w:right w:val="single" w:sz="6"/><w:insideH w:val="single" w:sz="6"/><w:insideV w:val="single" w:sz="6"/></w:tblBorders></w:tblPr>';
    var grid = "<w:tblGrid>" + head.map(function(){ return '<w:gridCol w:w="' + cw + '"/>'; }).join("") + "</w:tblGrid>";
    var x = "<w:tbl>" + tblPr + grid;
    x += "<w:tr>" + head.map(function(h){ return cell(h, 1, {b:true, align:"center", shade:true}); }).join("") + "</w:tr>";
    body.forEach(function(r){
      x += "<w:tr>" + r.map(function(c, i){ return cell(c, 1, {align: i === 0 ? "center" : "right"}); }).join("") + "</w:tr>";
    });
    x += "<w:tr>" + cell(TN_SENTENCE, n, {b:true, align:"center", shade:true}) + "</w:tr>";
    var sigTc = '<w:tc><w:tcPr><w:tcW w:w="' + (cw * n) + '" w:type="dxa"/><w:gridSpan w:val="' + n + '"/></w:tcPr>'
      + wPara_("") + wSigTable_() + wPara_("") + "</w:tc>";
    x += "<w:tr>" + sigTc + "</w:tr></w:tbl>";
    return x;
  }
  function tnDocxBodyBull_(rows){
    var out = [], chunk = 8, i, k;
    function copy(part){
      var t = [["م", "الاسم", "الوظيفة", "الجهة المنقول منها", "الجهة المنقول إليها", "ملاحظات"]];
      part.forEach(function(x, n){
        var d = x.data || x;
        t.push([String(n + 1), d.name || "", d.job || "", d.from || "", d.to || "", d.notes || ""]);
      });
      if(t.length === 1) t.push(["", "", "", "", "", ""]);
      out.push(wPara_(TN_ORG, {align:"center", sz:20}));
      out.push(wPara_(TN_TITLE[0], {align:"center", b:true, sz:32}));
      out.push(wPara_(TN_TITLE[1], {align:"center", b:true, sz:26}));
      out.push(wPara_(tnToday_(), {align:"center", sz:18}));
      out.push(wPara_(""));
      out.push(wBullTable_(t));
      out.push(wPara_(""));
    }
    if(!rows.length){ copy([]); out.push(wPara_("— — — — — — — — قص هنا — — — — — — — —", {align:"center", sz:16})); copy([]); return out.join(""); }
    for(i=0;i<rows.length;i+=chunk){
      var part = rows.slice(i, i + chunk);
      copy(part);
      out.push(wSpacer_(52));
      out.push(wPara_("— — — — — — — — قص هنا — — — — — — — —", {align:"center", sz:16}));
      copy(part);
      if(i + chunk < rows.length) out.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
    }
    return out.join("");
  }
  function tnSaveDocx_(name, blob){
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function(){ try{ URL.revokeObjectURL(a.href); a.remove(); }catch(e){} }, 60000);
    return blob.size;
  }

  var SECCACHE = {};
  function xlsxSaveNow(d, rows){
    var head = d.fields.map(function(f){ return f.l; });
    var body = rows.map(function(r){ return d.fields.map(function(f){ return String(r.data[f.k]==null?"":r.data[f.k]); }); });
    if(d.id === "bulletin" || d.id === "transfers" || d.id === "cancels"){
      var ncol = head.length;
      function lineAt(pos, txt){
        var r = [];
        for(var i=0;i<ncol;i++){ r.push(i === pos ? txt : ""); }
        return r;
      }
      var roles = TN_SIG.map(function(x){ return x[0]; });
      var sigRow = [];
      for(var i=0;i<ncol;i++){ sigRow.push(i < roles.length ? roles[i] : ""); }
      var blankRow = [];
      for(var j=0;j<ncol;j++){ blankRow.push(""); }
      body = body.concat([
        blankRow,
        lineAt(0, TN_SENTENCE),
        sigRow,
        blankRow,
        lineAt(ncol - 1, TN_APPROVE[0] + ": " + TN_APPROVE[1]),
        lineAt(0, "مكان ختم الشعار")
      ]);
    }
    var key = {schools:"schools",transfers:"transfers",workers:"workers",classes:"classes",daily:"daily",guards:"guards",bulletin:"bulletin",cancels:"cancels",staff:"staff"}[d.id] || "data";
    var nm = "tansik-" + key + "-" + new Date().toISOString().slice(0,10) + ".xlsx";
    var msg = document.getElementById("cadminmsg");
    try{
      saveXlsx(nm, d.label, head, body);
      if(msg) msg.textContent = "تم تجهيز ملف Excel فيه " + rows.length + " سجل (" + nm + "). لو الموبايل قال غير مدعوم، افتح الموقع من متصفح Chrome أو نزّل الملف من الكمبيوتر.";
    }catch(e){
      if(msg) msg.textContent = "تعذر إنشاء ملف Excel: " + (e && e.message ? e.message : e);
    }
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
      SECCACHE[curSec] = rows;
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
