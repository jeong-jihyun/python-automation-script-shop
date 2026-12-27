// 납품 묶음을 스크립트마다 만들어 풀고, 고객처럼 '넣을파일'에 파일을 넣어 실행해 본다. 원본과 같은 종료 코드가 나와야 한다.
// 사용: npm run check:kit   (python3와 openpyxl Pillow python-docx pypdf matplotlib 필요)
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { planTest, split } from "../lib/args.ts";
import { makeKit } from "../lib/kit.ts";
import { zip } from "../lib/zip.ts";
const root = fs.mkdtempSync(path.join(os.tmpdir(), "kit-")), launcher = fs.readFileSync("public/kit/run.py", "utf8"), bad = []; let n = 0, differ = [];
for (const s of JSON.parse(fs.readFileSync("public/lib/index.json", "utf8"))) {
  if (s.pc) continue; const b = JSON.parse(fs.readFileSync(`public/lib/${s.n}.json`, "utf8")), cmd = b.examples[0], words = split(cmd), d = path.join(root, s.n);
  // 고객 파일: 예시가 가리키는 샘플 파일을 그대로 고객 것으로 본다
  const slots = words.filter((w) => /^sample\w*(\/|$)/.test(w)), mine = new Map();
  for (const w of slots) for (const [k, v] of b.files) { const dir = w.includes("*") ? w.slice(0, w.lastIndexOf("/")) : w; if (k === w) mine.set(k.split("/").pop(), v); else if (k.startsWith(`${dir}/`)) mine.set(k.slice(dir.length + 1), v); }
  // 다른 파일을 가리키는 설정(json)은 판매자가 샘플 것을 쓰는 경우로 본다. 묶음에 설정과 그 파일이 함께 들어가야 한다
  for (const [k, v] of [...mine]) if (k.endsWith(".json") && mine.size > 1) { const said = Buffer.from(v, "base64").toString(); if (b.files.some(([f]) => !mine.has(f.split("/").pop()) && said.includes(f.split("/").pop()))) mine.delete(k); }
  if (slots.length && !mine.size) mine.set("보고서.txt".normalize("NFD"), "YQ=="); // 샘플이 없는 스크립트(173)
  const plan = planTest(cmd, [...mine.keys()]), test = { at: new Date().toISOString(), how: "app", total: mine.size, runs: 1, failed: 0, kept: plan.kept };
  if (plan.runs.length !== 1) { bad.push(`${s.n} 실행 ${plan.runs.length}번으로 계획됨: ${cmd}`); continue; }
  const file = path.join(root, "k.zip"); fs.writeFileSync(file, Buffer.from(await zip(makeKit({ title: `${s.title} '시험' "묶음"`, args: cmd, revisions: 1, test }, b, launcher)).arrayBuffer()));
  execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;z.extractall(sys.argv[2])", file, d]);
  if (slots.length && !fs.existsSync(path.join(d, "넣을파일"))) bad.push(`${s.n} 넣을파일 폴더 없음`);
  for (const [k, v] of mine) { const p = path.join(d, "넣을파일", k); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, Buffer.from(v, "base64")); }
  const r = spawnSync("python3", ["run.py"], { cwd: d, encoding: "utf8", timeout: 60000 }), out = r.stdout + r.stderr; n++;
  const same = [...mine].every(([k, v]) => fs.existsSync(path.join(d, "넣을파일", k)) && fs.readFileSync(path.join(d, "넣을파일", k)).equals(Buffer.from(v, "base64")));
  if (!same) bad.push(`${s.n} 고객 원본이 바뀜`);
  if (r.status !== 0 || /Traceback/.test(out) || !fs.existsSync(path.join(d, "결과"))) { bad.push(`${s.n} ${cmd}\n${out.slice(-500)}`); continue; }
  const got = fs.readdirSync(path.join(d, "결과"))[0], files = fs.readdirSync(path.join(d, "결과", got), { recursive: true }).filter((f) => fs.statSync(path.join(d, "결과", got, f)).isFile());
  // 원본을 직접 돌렸을 때와 만든 파일 수를 견준다
  const o = path.join(root, `${s.n}-o`); fs.mkdirSync(o); for (const [k, v] of [["main.py", Buffer.from(b.src)], ...b.files.map(([k, v]) => [k, Buffer.from(v, "base64")])]) { const p = path.join(o, k); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, v); }
  const list = () => fs.readdirSync(o, { recursive: true }).filter((f) => fs.statSync(path.join(o, f)).isFile() && !f.includes("__pycache__")).map((f) => `${f}:${fs.statSync(path.join(o, f)).mtimeMs}`), old = new Set(list());
  spawnSync("python3", ["-X", "utf8", "main.py", ...words], { cwd: o }); const made = list().filter((f) => !old.has(f)).length;
  if (made !== files.length - 1) differ.push(`${s.n} 원본 ${made}개, 묶음 ${files.length - 1}개: ${files.join(", ").slice(0, 200)}`);
}
console.log(`묶음 ${n}개 실행`); if (differ.length) console.log(`만든 파일 수가 다름 ${differ.length}건\n${differ.join("\n")}`);
if (bad.length) { console.log(`문제 ${bad.length}건\n${bad.join("\n---\n")}`); process.exit(1); } if (differ.length) process.exit(1); console.log("문제 없음"); fs.rmSync(root, { recursive: true });
