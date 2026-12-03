(async function(){
  const C = window.SITE_CONFIG;
  const data = await (await fetch("resources.json?v=" + Date.now())).json();
  const $ = s => document.querySelector(s);
  let dept = "all", q = "";
  document.title = C.siteName;
  $("#siteName").textContent = C.siteName;
  $("#tagline").textContent = C.tagline;
  const dn = id => (data.departments.find(d => d.id === id) || {}).name || id;
  function counts(id){return data.resources.filter(r => r.department === id).length}
  function renderDepts(){
    $("#depts").innerHTML = data.departments.map(d =>
      `<div class="dept ${dept===d.id?"active":""}" data-id="${d.id}"><div class="ic">${d.icon}</div><b>${d.name}</b><small>${counts(d.id)} ملف</small></div>`).join("");
    document.querySelectorAll(".dept").forEach(el => el.onclick = () => {
      dept = dept === el.dataset.id ? "all" : el.dataset.id; renderDepts(); renderRes();
      document.getElementById("library").scrollIntoView({behavior:"smooth"});
    });
  }
  function renderRes(){
    const list = data.resources.filter(r =>
      (dept === "all" || r.department === dept) &&
      (!q || (r.title + r.teacher + r.grade + r.type).includes(q)));
    $("#libTitle").textContent = dept === "all" ? "كل الملفات" : "ملفات " + dn(dept);
    $("#res").innerHTML = list.length ? list.map(r =>
      `<div class="res"><div><h3>${r.title}</h3><div class="meta"><span class="tag">${r.type}</span><span class="tag">${dn(r.department)}</span>${r.grade} · ${r.teacher} · ${r.date}</div></div><a class="btn solid" href="${r.url}" target="_blank" rel="noopener">فتح الملف</a></div>`).join("")
      : `<div class="empty">لا توجد ملفات مطابقة حاليا.</div>`;
  }
  function renderTeachers(){
    $("#teachers").innerHTML = data.teachers.map(t =>
      `<div class="card"><h3>${t.name}</h3><span class="tag">${dn(t.department)}</span><span class="tag">${t.stage}</span><p class="meta">${t.bio}</p></div>`).join("");
  }
  $("#q").oninput = e => { q = e.target.value.trim(); renderRes(); };
  const up = $("#uploadBtn");
  if (C.uploadFormUrl) { up.href = C.uploadFormUrl; } else { up.textContent = "رابط الرفع قريبا"; up.removeAttribute("href"); }
  renderDepts(); renderRes(); renderTeachers();
})();
