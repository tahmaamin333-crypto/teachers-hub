/* قسم العلاقات العامة: آخر منشورات صفحة الفيسبوك — يقرأ public-relations.json ويظهرها في الشريط والواجهة وصفحة العلاقات العامة */
(async function(){
  let data = null;
  try { data = await (await fetch("public-relations.json?v=" + Math.floor(Date.now()/3600000), {cache:"default"})).json(); } catch(e) { data = null; }
  const posts = ((data && data.posts) || []).filter(p => p && p.url).slice(0, 4);
  if (!posts.length) return; /* مفيش منشورات: الشريط يفضل زي ما هو على إعلانات الأقسام */
  const page = (data && data.page) || {};
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const when = iso => { try { return new Date(iso).toLocaleDateString("ar-EG", {day:"numeric", month:"long"}); } catch(e) { return ""; } };
  const pic = p => p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.remove()">` : "";
  const card = p => `<a class="prcard" href="${esc(p.url)}" target="_blank" rel="noopener">${pic(p)}<b>${esc(p.title)}</b><small><span class="prsrc">${esc(p.source || "العلاقات العامة")}</span> ${esc(when(p.publishedAt))} · افتح المنشور على فيسبوك ↗</small></a>`;
  const CSS = `.prwrap{margin:16px 0 8px}.prgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px}.prcard{display:flex;flex-direction:column;gap:6px;background:#fff;border:1px solid #e6e0f2;border-radius:14px;padding:10px;text-decoration:none;color:#2a1a4a;box-shadow:0 2px 8px rgba(91,42,158,.07)}.prcard img{width:100%;height:150px;object-fit:cover;border-radius:10px;display:block}.prcard b{font-size:15px;line-height:1.55}.prcard small{color:#6b6580;font-size:12px}.prnote{color:#6b6580;font-size:12px;margin:6px 0 0}.prsrc{display:inline-block;background:#f3eefc;color:#5b2a9e;border-radius:8px;padding:1px 7px;font-size:11px;font-weight:600}.tk-track a{color:inherit}`;
  function ensureCss(){ if(!document.getElementById("prcss")){ const st=document.createElement("style"); st.id="prcss"; st.textContent=CSS; document.head.appendChild(st); } }
  function ticker(){
    const tk = document.getElementById("tk"); if(!tk) return;
    if(tk.querySelector(".prtk")) return;
    const items = posts.map(p => `<span class="prtk"><b>📢 ${esc(p.source || "العلاقات العامة")}:</b> <a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.title)}</a></span>`).join("");
    tk.innerHTML = items + items;
    tk.style.animationDuration = Math.max(30, posts.length * 12) + "s";
  }
  function block(limit=posts.length){
    const shown = posts.slice(0,limit);
    return `<div class="prwrap"><h2>📰 آخر منشورات العلاقات العامة</h2>
      <div class="prgrid">${shown.map(card).join("")}</div>
      <p class="prnote">المنشورات من صفحة العلاقات العامة بالإدارة وصفحة مديرية التربية والتعليم بالجيزة على فيسبوك، وبتتحدّث تلقائيًا كل ساعتين. كل منشور بيفتح على أصله على فيسبوك.</p></div>`;
  }
  function home(){
    const h = document.getElementById("ghome"); if(!h || h.querySelector(".prwrap")) return;
    const d = document.createElement("div"); d.innerHTML = block(3);
    h.insertBefore(d.firstElementChild, h.firstChild);
  }
  function prPage(){
    if(!/^#\/pr(\/|$)/.test(location.hash)) return;
    const app = document.getElementById("app"); if(!app || app.querySelector(".prwrap")) return;
    const d = document.createElement("div"); d.innerHTML = block();
    const box = app.querySelector(".box");
    if(box && box.parentNode) box.parentNode.insertBefore(d.firstElementChild, box.nextSibling);
    else app.appendChild(d.firstElementChild);
  }
  function run(){ ensureCss(); ticker(); if(!location.hash || /^#\/?$/.test(location.hash)) home(); prPage(); }
  run();
  window.addEventListener("hashchange", () => setTimeout(run, 80));
  const app = document.getElementById("app");
  if(app) new MutationObserver(() => run()).observe(app, {childList:true});
  const tk = document.getElementById("tk");
  if(tk) new MutationObserver(() => run()).observe(tk, {childList:true});
  setTimeout(run, 1200); setTimeout(run, 3500);
})();
