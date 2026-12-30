/* بلوك «قرارات ونشرات» — بيقرا decisions.json وبيعرض القرارات المتأكدة من مصدر
   جوه أدوات شؤون العاملين والتوجيه المالي والإداري، وفي صفحة المراجع.
   البوابة: بوابة إدارة العياط التعليمية */
(function () {
  var DATA = 'decisions.json';
  var FULL = 'istifsarat.html';
  var CACHE = null;

  var CSS = '#decb{margin:14px 0;border:2px solid #7c4dff;border-radius:18px;padding:14px;'
    + 'background:linear-gradient(160deg,#f7f2ff 0%,#fff 65%);box-shadow:0 6px 18px rgba(91,42,158,.12);font-family:inherit}'
    + '#decb .dh{display:flex;align-items:center;gap:8px;font-weight:700;color:#3f1c72;font-size:16px;flex-wrap:wrap}'
    + '#decb .dh a{margin-inline-start:auto;font-size:12px;background:#5b2a9e;color:#fff;border-radius:999px;padding:4px 11px;text-decoration:none;font-weight:600}'
    + '#decb .dsub{font-size:12.5px;color:#5f5b6b;margin:6px 0 10px;line-height:1.7}'
    + '#decb ul{list-style:none;padding:0;margin:0}'
    + '#decb li{background:#fff;border:1px solid #e3d9ff;border-radius:12px;padding:9px 12px;margin:0 0 8px}'
    + '#decb li b{color:#3f1c72}'
    + '#decb li a{color:#5b2a9e;font-size:12.5px;text-decoration:none;border-bottom:1px dotted #5b2a9e}'
    + '#decb .dmeta{font-size:12px;color:#6b6678;margin-top:4px;line-height:1.6}'
    + '#decb .dnone{font-size:12px;color:#b45309;margin-top:8px;line-height:1.7}';

  function style() {
    if (document.getElementById('decbcss')) return;
    var s = document.createElement('style');
    s.id = 'decbcss'; s.textContent = CSS; document.head.appendChild(s);
  }

  function toolFor() {
    var p = (location.pathname || '').toLowerCase();
    var h = (location.hash || '').toLowerCase();
    if (p.indexOf('finance') >= 0 || h.indexOf('/finance') >= 0 || h.indexOf('/pay') >= 0) return 'finance';
    if (p.indexOf('shoon') >= 0 || p.indexOf('hr') >= 0 || h.indexOf('/hr') >= 0) return 'hr';
    if (p.indexOf('references') >= 0) return 'all';
    return 'all';
  }

  function host() {
    return document.getElementById('app') || document.querySelector('.wrap') || document.querySelector('main') || document.body;
  }

  function build(list, tool) {
    var box = document.createElement('div');
    box.id = 'decb';
    var h = document.createElement('div'); h.className = 'dh';
    h.appendChild(document.createTextNode('📑 قرارات ونشرات موثقة'));
    var a = document.createElement('a'); a.href = FULL; a.textContent = 'كل القرارات والاستفسارات ←';
    h.appendChild(a); box.appendChild(h);
    var sub = document.createElement('div'); sub.className = 'dsub';
    sub.textContent = 'القرارات اللي بتتكرر في استفسارات الزملاء، وكل واحد بلينك مصدره. اللي مصدره مش موجود مش مكتوب هنا كأنه مؤكد.';
    box.appendChild(sub);
    var ul = document.createElement('ul');
    list.forEach(function (d) {
      var li = document.createElement('li');
      var t = document.createElement('b');
      t.textContent = 'قرار ' + d.num + (d.year ? (' / ' + d.year) : '');
      li.appendChild(t);
      li.appendChild(document.createTextNode(' — ' + d.title));
      var m = document.createElement('div'); m.className = 'dmeta';
      if (d.date) m.appendChild(document.createTextNode('التاريخ: ' + d.date + ' · '));
      var src = document.createElement('a');
      src.href = d.source; src.target = '_blank'; src.rel = 'noopener';
      src.textContent = 'المصدر: ' + (d.sourceName || 'رابط');
      m.appendChild(src);
      li.appendChild(m);
      ul.appendChild(li);
    });
    box.appendChild(ul);
    if (tool === 'all') {
      var n = document.createElement('div'); n.className = 'dnone';
      n.textContent = 'فيه كذا قرار اتذكر في الجروب من غير مصدر متاح — مسجلين في صفحة القرارات تحت «مصدره مش موجود».';
      box.appendChild(n);
    }
    return box;
  }


  function placeAnchor() {
    var dpin = document.getElementById('dpin');
    if (dpin && dpin.parentNode) return dpin;
    var hb = document.querySelector('#ghome .home-action-buttons');
    if (hb && hb.parentNode) return hb;
    var mg = document.getElementById('mgrcards');
    if (mg && mg.parentNode) return mg;
    return null;
  }

  function ensurePlace(box) {
    var a = placeAnchor();
    if (!a || !a.parentNode) return;
    if (box.previousElementSibling !== a) a.parentNode.insertBefore(box, a.nextSibling);
  }

  function mount() {
    var tool = toolFor();
    var h = host();
    if (!h) return;
    var existing = document.getElementById('decb');
    if (existing) existing.parentNode.removeChild(existing);
    if (!CACHE) {
      fetch(DATA, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
        CACHE = j; mount();
      }).catch(function () { });
      return;
    }
    var list = (CACHE.verified || []).filter(function (d) {
      if (tool === 'all') return true;
      return d.tool === tool || d.tool === 'decisions';
    });
    if (!list.length) list = (CACHE.verified || []).slice(0, 4);
    style();
    var box = build(list, tool);
    var anchor = placeAnchor();
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor.nextSibling);
    else {
      var first = h.firstElementChild;
      if (first && first.nextSibling) h.insertBefore(box, first.nextSibling);
      else h.appendChild(box);
    }
  }

  var last = '';
  function tick() {
    var key = location.pathname + location.hash;
    var box = document.getElementById('decb');
    if (key === last && box) { ensurePlace(box); return; }
    last = key;
    setTimeout(mount, 400);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();
  window.addEventListener('hashchange', tick);
  setInterval(tick, 1500);
})();
