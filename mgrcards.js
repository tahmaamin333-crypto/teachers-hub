/* كروت متابعات مدير عام الإدارة ووكيل الإدارة — بلوك ثابت في الصفحة الرئيسية.
   صور جاهزة زي ما هي، من غير قص ولا تعديل. الضغط على الكارت بيفتحه بحجمه الكامل. */
(function () {
  var CARDS = [
    { src: "mgr-followup.jpg", cap: "كروت متابعات مدير عام الإدارة" },
    { src: "deputy-followup.jpg?v=2", cap: "كروت متابعات وكيل الإدارة — الأستاذ أحمد قاسم" }
  ];

  var CSS = ""
    + "#mgrcards{margin:16px 0 8px;padding:12px;border:2px solid #f08a24;border-radius:18px;"
    + "background:linear-gradient(160deg,#fffaf2 0%,#ffffff 70%);box-shadow:0 6px 18px rgba(240,138,36,.14)}"
    + "#mgrcards .mh{font-size:15.5px;font-weight:700;color:#7a3d00;margin:0 0 10px;display:flex;align-items:center;gap:6px}"
    + "#mgrcards .mg{display:grid;grid-template-columns:1fr 1fr;gap:12px}"
    + "@media(max-width:760px){#mgrcards .mg{grid-template-columns:1fr}}"
    + "#mgrcards figure{margin:0;background:#fff;border:1px solid #f0dcc0;border-radius:14px;overflow:hidden}"
    + "#mgrcards a{display:block;text-decoration:none;color:inherit}"
    + "#mgrcards img{display:block;width:100%;height:auto;max-width:100%;background:#fff}"
    + "#mgrcards figcaption{font-size:12.5px;color:#5f5b6b;padding:8px 10px;line-height:1.65;border-top:1px solid #f0dcc0}"
    + "#mgrcards .mtip{font-size:12px;color:#7a748c;margin:9px 0 0;line-height:1.6}";

  function st() {
    if (document.getElementById("mgrcards-css")) return;
    var s = document.createElement("style");
    s.id = "mgrcards-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function build() {
    var box = document.createElement("section");
    box.id = "mgrcards";
    box.setAttribute("aria-label", "كروت متابعات مدير ووكيل الإدارة");
    var h = document.createElement("div");
    h.className = "mh";
    h.textContent = "📇 كروت المتابعة";
    box.appendChild(h);
    var g = document.createElement("div");
    g.className = "mg";
    CARDS.forEach(function (c) {
      var f = document.createElement("figure");
      var a = document.createElement("a");
      a.href = c.src;
      a.target = "_blank";
      a.rel = "noopener";
      var im = document.createElement("img");
      im.src = c.src;
      im.alt = c.cap;
      im.loading = "eager";
      im.decoding = "async";
      a.appendChild(im);
      f.appendChild(a);
      var cap = document.createElement("figcaption");
      cap.textContent = c.cap;
      f.appendChild(cap);
      g.appendChild(f);
    });
    box.appendChild(g);
    var tip = document.createElement("p");
    tip.className = "mtip";
    tip.textContent = "اضغط على الكارت يفتح بحجمه الكامل.";
    box.appendChild(tip);
    return box;
  }

  function place() {
    var gh = document.getElementById("ghome");
    if (!gh) return;
    var box = document.getElementById("mgrcards");
    if (!box) { st(); box = build(); }
    var first = gh.firstElementChild;
    if (box.parentNode === gh && box === first) return;
    if (first) gh.insertBefore(box, first); else gh.appendChild(box);
  }

  function boot() {
    place();
    if (!window.__mgrcObs) {
      window.__mgrcObs = 1;
      window.addEventListener("hashchange", function () { setTimeout(place, 250); });
      setInterval(place, 1400);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
