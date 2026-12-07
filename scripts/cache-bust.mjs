// Keeps the ?v= cache-buster numbers in index.html in sync with the real js files.
// Usage: node scripts/cache-bust.mjs           -> fixes index.html + .cache-manifest.json
//        node scripts/cache-bust.mjs --check   -> exits 1 when something needs fixing
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

const GUARDED = ["app.js", "sections.js", "config.js", "pr.js"];
const MANIFEST = ".cache-manifest.json";
const OPEN = '<script src="';
const NL = String.fromCharCode(10);
const check = process.argv.includes("--check");

const digest = (f) => createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 16);
const tagOf = (file, v) => OPEN + file + "?v=" + v + '"></script>';

function findTag(html, file) {
  const at = html.indexOf(OPEN + file);
  if (at < 0) return null;
  const end = html.indexOf("</script>", at);
  if (end < 0) return null;
  const raw = html.slice(at, end + 9);
  const q2 = raw.indexOf('"', OPEN.length);
  const src = raw.slice(OPEN.length, q2);
  const q = src.indexOf("?v=");
  return { raw: raw, v: q >= 0 ? Number(src.slice(q + 3)) || null : null };
}

let html = readFileSync("index.html", "utf8");
let manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, "utf8")) : {};
let dirty = false;
const problems = [];

for (const file of GUARDED) {
  if (!existsSync(file)) { console.log("- " + file + ": not in repo, skipped"); continue; }
  const sha = digest(file);
  const rec = manifest[file] || {};
  const found = findTag(html, file);
  if (!found) {
    if (!html.includes("</head>")) { problems.push(file + ": reference missing and no </head> to insert before"); continue; }
    const nv = (rec.v || 0) + 1;
    html = html.replace("</head>", tagOf(file, nv) + NL + "</head>");
    manifest[file] = { v: nv, sha: sha };
    dirty = true;
    console.log("+ " + file + ": reference was missing, restored at v=" + nv);
    continue;
  }
  let v = found.v;
  if (v === null) {
    v = (rec.v || 0) + 1;
    html = html.replace(found.raw, tagOf(file, v));
    dirty = true;
    console.log("~ " + file + ": version was missing, set v=" + v);
  } else if (rec.sha && rec.sha !== sha) {
    const nv = Math.max(v, rec.v || 0) + 1;
    html = html.replace(found.raw, tagOf(file, nv));
    console.log("^ " + file + ": file changed, v=" + v + " -> v=" + nv);
    v = nv;
    dirty = true;
  }
  if (!manifest[file] || manifest[file].v !== v || manifest[file].sha !== sha) {
    manifest[file] = { v: v, sha: sha };
    dirty = true;
  }
}

if (problems.length) { problems.forEach((p) => console.error("ERROR " + p)); process.exit(2); }
if (!dirty) { console.log("cache-buster in sync"); process.exit(0); }
if (check) { console.error("index.html cache-buster is out of sync: run node scripts/cache-bust.mjs"); process.exit(1); }
writeFileSync("index.html", html);
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + NL);
console.log("updated index.html and " + MANIFEST);
