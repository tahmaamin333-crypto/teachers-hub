// بوابة اليوم: تقرر هل ننفّذ «فحص الأقسام» في التشغيل ده ولا لأ.
// الهدف: كرون كل ساعة، لكن الفحص يتنفّذ مرة واحدة بس في اليوم — أول ساعة القاهرة ٢ أو أكتر.
// لو جيت هاب أخّرت التشغيل، أول تشغيل يوصل بعد الساعة ٢ هو اللي ينفّذ (مش هيضيع اليوم).
// ولو عدّت الساعة ٦ (٤ ساعات بعد ٢) واليوم لسه ماتنفذش، ينفّذ كتشغيل احتياطي.
// منع التكرار: بنقرا من GitHub API تشغيلات النهاردة، وبنعتبر اليوم اتنفذ لو فيه تشغيل
// نجح فيه خطوة «فحص الأقسام (dry-run)».
import fs from 'node:fs';

const REPO = process.env.GITHUB_REPOSITORY || 'tahmaamin333-crypto/teachers-hub';
const TOKEN = process.env.GH_TOKEN || '';
const WF = 'daily.yml';
const SCAN_STEP = 'فحص الأقسام (dry-run)';
const TZ = 'Africa/Cairo';

const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false }).formatToParts(new Date());
const get = t => (parts.find(p => p.type === t) || {}).value;
const today = `${get('year')}-${get('month')}-${get('day')}`;
const hour = Number(get('hour'));

const out = (k, v) => {
  console.log(`${k}=${v}`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
};
const done = (run, mode, why) => {
  console.log(`قرار البوابة: ${why}`);
  out('run', String(run));
  out('mode', mode);
  out('today', today);
  process.exit(0);
};

async function api(path) {
  const res = await fetch('https://api.github.com' + path, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'daily-gate', ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}) }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} على ${path}`);
  return res.json();
}

async function ranToday() {
  const list = await api(`/repos/${REPO}/actions/workflows/${WF}/runs?per_page=50&created=${today}`);
  const runs = (list.workflow_runs || []).filter(r => r.status === 'completed' && r.conclusion === 'success' && String(r.id) !== String(process.env.GITHUB_RUN_ID || ''));
  for (const r of runs) {
    let jobs;
    try { jobs = await api(`/repos/${REPO}/actions/runs/${r.id}/jobs?per_page=20`); }
    catch (e) { console.log(`تعذّر قراءة وظائف التشغيل ${r.id}: ${e.message}`); continue; }
    for (const j of jobs.jobs || []) {
      for (const s of j.steps || []) {
        if (s.name === SCAN_STEP && s.conclusion === 'success') return { ran: true, runId: r.id };
      }
    }
  }
  return { ran: false };
}

async function main() {
  console.log(`ساعة القاهرة: ${hour} — تاريخ القاهرة: ${today} — الحدث: ${process.env.GITHUB_EVENT_NAME}`);

  if (process.env.GITHUB_EVENT_NAME === 'workflow_dispatch') done(true, 'manual', 'تشغيل يدوي — ينفّذ على طول');
  if (hour < 2) done(false, 'too-early', `الساعة ${hour} قبل ٢ الفجر — ننتظر`);

  let r;
  try { r = await ranToday(); }
  catch (e) {
    done(true, 'api-error', `تعذّر التحقق من تشغيلات النهاردة (${e.message}) — ننفّذ احتياطًا`);
  }
  if (r.ran) done(false, 'already-done', `الفحص اتنفّذ النهاردة خلاص (تشغيل ${r.runId})`);

  const fallback = hour >= 6;
  done(true, fallback ? 'fallback' : 'primary', fallback
    ? `الساعة ${hour} واليوم لسه ماتنفذش — تشغيل احتياطي`
    : `أول تشغيل بعد ٢ الفجر — ينفّذ`);
}

main().catch(e => {
  console.log(`خطأ غير متوقع في البوابة: ${e.message} — ننفّذ احتياطًا`);
  out('run', 'true');
  out('mode', 'error');
  process.exit(0);
});
