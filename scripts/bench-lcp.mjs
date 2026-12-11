// Mede a home no perfil de celular do Lighthouse N vezes e imprime a mediana e a faixa.
// Uso: node scripts/bench-lcp.mjs [url] [rodadas]   (com o build estático servido)
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.argv[2] ?? "http://localhost:61137/";
const runs = Number(process.argv[3] ?? 3);
const dir = mkdtempSync(join(tmpdir(), "bench-"));
const rows = [];
for (let i = 0; i < runs; i++) {
  const out = join(dir, `r${i}.json`);
  execFileSync(`npx -y lighthouse@12.8.2 ${url} --quiet --chrome-flags=--headless=new --only-categories=performance --output=json --output-path="${out}"`, { stdio: "ignore", shell: true });
  const r = JSON.parse(readFileSync(out, "utf8"));
  const a = r.audits;
  const main = Object.fromEntries(a["mainthread-work-breakdown"].details.items.map((x) => [x.group, Math.round(x.duration)]));
  rows.push({
    score: Math.round(r.categories.performance.score * 100),
    lcp: Math.round(a["largest-contentful-paint"].numericValue),
    fcp: Math.round(a["first-contentful-paint"].numericValue),
    tbt: Math.round(a["total-blocking-time"].numericValue),
    dom: a["dom-size"]?.numericValue,
    obsFcp: Math.round(a.metrics.details.items[0].observedFirstContentfulPaint),
    obsLcp: Math.round(a.metrics.details.items[0].observedLargestContentfulPaint),
    script: main.scriptEvaluation ?? 0,
    style: main.styleLayout ?? 0,
    other: main.other ?? 0,
  });
}
const med = (k) => rows.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const span = (k) => `${Math.min(...rows.map((r) => r[k]))}-${Math.max(...rows.map((r) => r[k]))}`;
for (const k of Object.keys(rows[0])) console.log(`${k.padEnd(6)} mediana ${String(med(k)).padStart(6)}  faixa ${span(k)}`);
