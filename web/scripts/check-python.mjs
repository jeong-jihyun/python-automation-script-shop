// 앱의 실행기로 모든 스크립트의 실행 예시를 돌려 본다. 멈추거나(crash) 옵션 오류(2)가 나면 실패.
// 사용: npm run build && npx next start  →  npm run check:python   (인터넷이 막힌 곳에서는 PYODIDE_DIR에 전체 배포본 폴더)
import { chromium } from "playwright";
import fs from "node:fs";
const base = process.argv[2] || "http://localhost:3000", dir = process.env.PYODIDE_DIR;
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), ctx = await b.newContext(), p = await ctx.newPage();
if (dir) await ctx.route("https://cdn.jsdelivr.net/pyodide/**", (r) => r.fulfill({ path: `${dir}/${r.request().url().split("/").pop()}`, headers: { "access-control-allow-origin": "*" } }));
p.on("console", (m) => m.type() === "error" && console.log("화면 오류:", m.text().slice(0, 300)));
await p.goto(`${base}/privacy`);
await p.evaluate(() => { let w = new Worker("/py/worker.js"); window.run = (job) => new Promise((ok) => { const t = setTimeout(() => { w.terminate(); w = new Worker("/py/worker.js"); ok({ fail: "60초 넘음" }); }, 60000); w.onmessage = ({ data }) => { if (data.done || data.fail) { clearTimeout(t); ok(data.fail ? data : { ...data.done, files: data.done.files.map((f) => [f.name, f.size, !!(f.rows || f.text || f.bytes)]) }); } }; w.postMessage(job); }); });
const bad = []; let runs = 0, ran = 0, made = 0; const codes = {};
for (const s of JSON.parse(fs.readFileSync("public/lib/index.json", "utf8"))) {
  if (s.pc) continue; ran++;
  const r = await p.evaluate(async (n) => { const x = await (await fetch(`/lib/${n}.json`)).json(), u8 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)), files = [["main.py", new TextEncoder().encode(x.src)], ...x.files.map(([k, v]) => [k, u8(v)])], out = []; for (const cmd of x.examples) out.push([cmd, await window.run({ tools: x.tools, cmd, files })]); return out; }, s.n);
  r.forEach(([cmd, x]) => { runs++; made += x.files?.length ?? 0; codes[x.code] = (codes[x.code] ?? 0) + 1; if (x.fail || x.crash || x.code === 2) bad.push(`${s.n} ${cmd} → ${x.fail ?? x.code}\n${(x.out ?? "").slice(-300)}`); });
}
await b.close(); console.log(`스크립트 ${ran}개, 실행 ${runs}번, 만든 파일 ${made}개, 종료 코드 ${JSON.stringify(codes)}`);
if (bad.length) { console.log(`문제 ${bad.length}건\n${bad.join("\n---\n")}`); process.exit(1); } console.log("문제 없음");
