#!/usr/bin/env node
// فحص أقسام الموقع اليومي (المرحلة ١: بدون AI، وبدون أي كتابة على البيانات).
// الاستخدام:
//   node tools/daily/check.mjs --all --dry-run
//   node tools/daily/check.mjs --section notes --dry-run
// المخرجات: تقرير Markdown في reports/YYYY-MM-DD.md + ملخص على الشاشة.
// مفيش أي تعديل على ملفات البيانات في الوضع dry-run.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const getArg = (name, def = null) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def;
};
const ALL = args.includes('--all');
const SECTION = getArg('section');
const WRITE = args.includes('--write');           // مش مفعّل في المرحلة ١
const DRY = !WRITE;
const OUT_DIR = getArg('out', 'reports');

const norm = s => String(s || '')
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
  .replace(/\s+/g, ' ').trim().toLowerCase();

const isUrl = u => /^https?:\/\/[^\s]+$/i.test(String(u || ''));
const today = new Date();
const iso = today.toISOString().slice(0, 10);
const cairo = new Intl.DateTimeFormat('ar-EG', { timeZone: 'Africa/Cairo', dateStyle: 'full', timeStyle: 'short' }).format(today);

async function readJson(file) {
  if (!existsSync(file)) return { missing: true };
  try { return { data: JSON.parse(await readFile(file, 'utf8')) }; }
  catch (e) { return { error: e.message }; }
}

function itemsOf(data, cfg) {
  if (cfg.root === 'list') return Array.isArray(data) ? data : [];
  const arr = data && data[cfg.itemsKey];
  return Array.isArray(arr) ? arr : [];
}

const DAY = 86400000;
function ageDays(v) {
  if (!v) return null;
  const d = new Date(v);
  if (isNaN(d.getTime())) return null;
  return Math.floor((today - d) / DAY);
}

async function loadContext() {
  const ctx = {};
  const schools = await readJson('schools.json');
  ctx.schoolNames = new Set((Array.isArray(schools.data) ? schools.data : []).map(s => norm(s.name)));
  const ls = await readJson('links-status.json');
  const links = ls.data && Array.isArray(ls.data.links) ? ls.data.links : [];
  ctx.broken = new Set(links.filter(l => l && l.ok === false).map(l => String(l.url)));
  ctx.linksKnown = new Set(links.map(l => String(l.url)));
  return ctx;
}

function checkSection(cfg, data, ctx) {
  const items = itemsOf(data, cfg);
  const issues = { schema: [], dup: [], badUrl: [], broken: [], stale: [], orphan: [], coverage: [] };

  for (const it of items) {
    for (const f of (cfg.required || [])) {
      const v = it[f];
      if (v === undefined || v === null || String(v).trim() === '') {
        issues.schema.push({ title: it[cfg.titleKey] || it.url || '(بدون عنوان)', field: f });
      }
    }
    if (it.url !== undefined && !isUrl(it.url)) issues.badUrl.push({ title: it[cfg.titleKey], url: it.url });
    if (it.url && ctx.broken.has(String(it.url))) issues.broken.push({ title: it[cfg.titleKey], url: it.url });
    if (cfg.schoolField && it[cfg.schoolField] && !ctx.schoolNames.has(norm(it[cfg.schoolField]))) {
      issues.orphan.push({ title: it[cfg.titleKey], value: it[cfg.schoolField] });
    }
  }

  // التكرار
  const seen = new Map();
  for (const it of items) {
    const k = norm(it[cfg.dupKey]);
    if (!k) continue;
    if (seen.has(k)) issues.dup.push({ title: it[cfg.titleKey], key: k });
    else seen.set(k, true);
  }

  // قدم المحتوى
  if (cfg.dateField && cfg.staleDays) {
    for (const it of items) {
      const a = ageDays(it[cfg.dateField]);
      if (a !== null && a > cfg.staleDays) issues.stale.push({ title: it[cfg.titleKey], age: a });
    }
  }

  // التغطية (كل تصنيف لازم فيه عنصر واحد على الأقل)
  if (cfg.coverageField) {
    const buckets = new Map();
    for (const it of items) {
      const b = String(it[cfg.coverageField] || '(فاضي)');
      buckets.set(b, (buckets.get(b) || 0) + 1);
    }
    for (const [b, n] of buckets) if (n < (cfg.minPerBucket || 1)) issues.coverage.push({ bucket: b, n });
  }

  const total = items.length;
  const wouldRemove = issues.broken.length;
  const changePct = total ? Math.round((wouldRemove / total) * 1000) / 10 : 0;
  const overCap = wouldRemove > (cfg.maxRemovalsPerRun ?? 5);
  const overPct = changePct > (cfg.maxChangePct ?? 20);
  const verdict = (overCap || overPct) ? 'يتوقف ويراجع يدوي' : (wouldRemove ? 'جاهز للكتابة' : 'سليم');

  const issueCount = Object.values(issues).reduce((a, l) => a + l.length, 0);
  return { cfg, total, issues, issueCount, wouldRemove, changePct, overCap, overPct, verdict };
}

function sectionMd(r) {
  const { cfg, issues } = r;
  const line = (label, arr, fmt) => arr.length ? `- ${label}: **${arr.length}** — ${arr.slice(0, 3).map(fmt).join(' / ')}` : null;
  const rows = [
    line('حقول ناقصة', issues.schema, x => `${x.title} (${x.field})`),
    line('روابط بصيغة غلط', issues.badUrl, x => String(x.url).slice(0, 60)),
    line('روابط مكسورة', issues.broken, x => String(x.url).slice(0, 60)),
    line('تكرار', issues.dup, x => x.title),
    line('محتوى قديم', issues.stale, x => `${x.title} (${x.age} يوم)`),
    line('مراجع مش موجودة', issues.orphan, x => `${x.title} → ${x.value}`),
    line('تغطية ناقصة', issues.coverage, x => `${x.bucket}: ${x.n}`),
  ].filter(Boolean);
  return [
    `### ${cfg.name} (${cfg.file})`,
    '',
    `- العناصر: **${r.total}** · ملاحظات: **${r.issueCount}** · مرشح للحذف: **${r.wouldRemove}** (${r.changePct}% من القسم)`,
    `- القرار: **${r.verdict}**${r.overCap ? ' (تجاوز سقف الحذف)' : ''}${r.overPct ? ' (تجاوز نسبة التغيير)' : ''}`,
    ...rows,
    ''
  ].join('\n');
}

async function main() {
  const cfgAll = JSON.parse(await readFile('tools/daily/sections.json', 'utf8'));
  const sections = cfgAll.sections || [];
  const picked = ALL ? sections : sections.filter(s => s.id === SECTION);
  if (!picked.length) {
    console.error('قسم غير معروف. استخدم --all أو --section <id>');
    process.exit(2);
  }
  const ctx = await loadContext();
  const results = [];

  for (const cfg of picked) {
    const { data, missing, error } = await readJson(cfg.file);
    if (missing || error) {
      results.push({ cfg, total: 0, issues: { schema: [], dup: [], badUrl: [], broken: [], stale: [], orphan: [], coverage: [] },
        issueCount: 1, wouldRemove: 0, changePct: 0, verdict: missing ? 'الملف مش موجود' : 'الملف مش JSON سليم' });
      continue;
    }
    results.push(checkSection(cfg, data, ctx));
  }

  const totalIssues = results.reduce((a, r) => a + r.issueCount, 0);
  const md = [
    `# تقرير الأقسام اليومي — ${iso}`,
    '',
    `**التوقيت:** ${cairo}`,
    `**الوضع:** ${DRY ? 'تجربة بدون كتابة (dry-run)' : 'كتابة مفعّلة'}`,
    `**الأقسام:** ${results.length} · **إجمالي الملاحظات:** ${totalIssues}`,
    '',
    '| القسم | العناصر | ملاحظات | مرشح للحذف | القرار |',
    '|---|---|---|---|---|',
    ...results.map(r => `| ${r.cfg.name} | ${r.total} | ${r.issueCount} | ${r.wouldRemove} | ${r.verdict} |`),
    '',
    '## التفاصيل',
    '',
    ...results.map(sectionMd),
    '---',
    '',
    'المرحلة ١: مفيش أي تعديل على بيانات الموقع في الوضع ده. أي كتابة هتتفعّل بعد أسبوع مراجعة.',
    ''
  ].join('\n');

  await mkdir(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, `${iso}.md`);
  await writeFile(outFile, md, 'utf8');

  const summary = [
    `### تقرير الأقسام — ${iso} (${DRY ? 'dry-run' : 'كتابة'})`,
    '',
    '| القسم | العناصر | ملاحظات | مرشح للحذف | القرار |',
    '|---|---|---|---|---|',
    ...results.map(r => `| ${r.cfg.name} | ${r.total} | ${r.issueCount} | ${r.wouldRemove} | ${r.verdict} |`)
  ].join('\n');
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const fs = await import('node:fs/promises');
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  }
  console.log(`\nالتقرير: ${outFile}`);
}

main().catch(e => { console.error('فشل الفحص:', e.message); process.exit(1); });
