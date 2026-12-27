// 고객 샘플 테스트, 결과 받기, 납품 묶음, 수정 요청을 네 크기에서 눌러 본다. 서버는 가짜, 파이썬은 진짜로 돌린다.
// 사용: npm run build && npx next start  →  npm run check:delivery   (인터넷이 막힌 곳에서는 PYODIDE_DIR)
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const base = process.argv[2] || "http://localhost:3000", dir = process.env.PYODIDE_DIR; fs.mkdirSync("layout-check", { recursive: true });
const env = { ...process.env, LC_ALL: "C.UTF-8" }; // 언어 설정이 없으면 한글 파일 이름이 download로 바뀐다
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, env } : { env });
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "seller@example.com", app_metadata: { provider: "kakao" }, user_metadata: { name: "판매자" }, created_at: "2026-12-27T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 36000;
const session = JSON.stringify({ access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`, token_type: "bearer", expires_in: 36000, expires_at: exp, refresh_token: "r", user });
const order = { id: "20000000-0000-4000-8000-000000000000", title: "지점별 매출 CSV 합치기", market: "kmong", currency: "KRW", amount: 90000, due: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), step: 2, state: "open", checks: ["in", "out", "env", "smp"], request: "지점 12곳의 11월 매출 CSV를 한 파일로 합쳐 주세요.", memo: "", script: "001", args: "sample -o output/합계.csv", template: null, test: null, revisions: 1, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null, sample: false, created_at: "2026-12-01T00:00:00Z" };
const csv = (name, text) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
for (const width of [360, 390, 884, 1440]) {
  const db = { hand_orders: [{ ...order }], hand_products: [], hand_inquiries: [], hand_templates: [], hand_settings: [], hand_runs: [{ script: "150", result: "ok", ran_at: "2026-12-01T00:00:00+00:00" }] }; let down = false, leaked = [];
  const ctx = await b.newContext({ viewport: { width, height: 900 }, acceptDownloads: true }), p = await ctx.newPage(), errs = [], wide = width >= 820; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.route((u) => !u.href.startsWith(base) && !/^(blob|data):/.test(u.href), async (r) => {
    const q = r.request(), u = new URL(q.url()), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (u.hostname === "cdn.jsdelivr.net") return dir ? r.fulfill({ path: `${dir}/${u.pathname.split("/").pop()}`, headers: { "access-control-allow-origin": "*" } }) : r.continue();
    if (q.method() === "OPTIONS") return json({}); if (/비밀고객/.test(q.postData() ?? "")) leaked.push(u.pathname); if (down) return r.abort();
    const t = u.pathname.split("/").pop(); if (!db[t]) return json(user);
    const id = u.searchParams.get("id")?.slice(3), one = db[t].find((x) => x.id === id);
    if (q.method() === "GET") return json(db[t]);
    if (q.method() === "POST" && t === "hand_runs") { for (const x of q.postDataJSON()) db[t] = [...db[t].filter((y) => y.script !== x.script), x]; return json([], 201); }
    if (q.method() === "POST") { const x = { version: 1, created_at: new Date().toISOString(), ...q.postDataJSON() }; db[t] = [x, ...db[t].filter((y) => y.id !== x.id)]; return json(x, 201); }
    if (q.method() === "DELETE" && t === "hand_runs") { assert.equal(u.searchParams.get("owner"), `eq.${user.id}`); db[t] = u.searchParams.get("result") ? db[t].filter((x) => x.result !== "error") : []; return json([]); }
    if (q.method() === "DELETE") { db[t] = db[t].filter((x) => x.id !== id); if (t === "hand_templates") db.hand_orders.forEach((o) => { if (o.template === id) o.template = null; }); return json([]); }
    if (!one) return json([]); const ch = q.postDataJSON(), next = { ...one, ...ch }; if ((next.script !== one.script || next.args !== one.args) && !("test" in ch)) next.test = null;
    if (next.step > 2 && next.test?.failed !== 0) return json({ code: "23514", message: "hand_orders_tested" }, 400); Object.assign(one, next); return json([one]);
  });
  const fits = async (name, full = false) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll("main a:not(p a),main button,main summary,main input:not([type=radio],[type=checkbox]),main select")].filter((e) => e.offsetHeight && e.offsetHeight < 44).map((e) => e.textContent)]); assert.ok(w[0] <= w[1], `${name} 가로 넘침 ${w[0]}`); assert.deepEqual(w[2], [], `${name} 작은 버튼`); await p.screenshot({ path: `layout-check/d-${width}-${name}.png`, fullPage: full }); };
  const o = db.hand_orders[0], url = `${base}/orders/${order.id}`, names = (f) => execFileSync("python3", ["-c", "import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print('\\n'.join(z.namelist()))", f], { encoding: "utf8" }).trim().split("\n");
  const down1 = async (act) => { const [d] = await Promise.all([p.waitForEvent("download"), act()]), f = path.join(os.tmpdir(), `d-${width}-${Date.now()}`); await d.saveAs(f); return [d.suggestedFilename(), f]; };
  await ctx.addInitScript((s) => localStorage.setItem("jadongson.auth", s), session); await p.goto(url); const input = p.locator("input[type=file]"), btn = (n) => p.getByRole("button", { name: n });
  // 샘플 없이는 시험할 수 없다
  await p.getByText("고객 샘플 0개", { exact: true }).waitFor(); assert.ok(await btn("샘플을 고르면 테스트할 수 있어요").isDisabled()); await fits("start");
  await input.setInputFiles([{ name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") }]); await p.getByText("고객 샘플 1개", { exact: true }).waitFor();
  // 폴더째 처리하는 스크립트: 오류가 나면 납품으로 못 넘어가고, 어느 파일인지 찾는다
  const good = [csv("비밀고객 강남.csv", "지점,금액\n강남,100\n"), csv("부산.csv", "지점,금액\n부산,200\n")], broken = { name: "깨진 파일.csv", mimeType: "text/csv", buffer: Buffer.from([0xff, 0xfe, 0x80, 0x81, 0x0a, 0xff]) };
  await input.setInputFiles([...good, broken]); await btn("샘플 3개 모두 테스트").click(); await btn("다시 테스트").waitFor({ timeout: 60000 });
  await p.getByRole("heading", { name: /^오류 1개$/ }).waitFor(); assert.equal(await btn("납품 준비로").count(), 0); assert.equal(o.test.failed, 1); await fits("fail"); await btn("어느 파일 때문인지 찾기").click(); await p.getByText("3개 중 1개에서 오류가 났어요").waitFor({ timeout: 60000 }); assert.ok((await p.locator(".res summary").first().innerText()).includes("깨진 파일.csv")); await fits("find");
  // 작업에 다녀와도 고른 파일이 남아 있다
  await btn("작업으로 되돌리기").click(); await p.getByText("고른 파일 3개").waitFor(); await btn("이 설정으로 테스트 단계 가기").click(); await p.getByText("고객 샘플 3개", { exact: true }).waitFor(); await p.getByText(/오류 1번/).waitFor();
  await input.setInputFiles(good); await btn("샘플 2개 모두 테스트").click(); await btn("결과가 맞아요").waitFor({ timeout: 60000 }); await p.locator(".tb td").first().waitFor(); assert.equal(o.test, null, "눈으로 확인하기 전에는 통과로 적지 않는다"); await fits("pass", true);
  { const [n, f] = await down1(() => btn("결과 모두 받기").click()); assert.equal(n, "테스트 결과 파일.zip"); assert.deepEqual(names(f), ["output/합계.csv"]); const [m, g] = await down1(() => btn("output/합계.csv 받기").click()); assert.equal(m, "합계.csv"); assert.ok(fs.readFileSync(g, "utf8").includes("비밀고객 강남.csv")); }
  await btn("결과가 맞아요").click(); await p.getByText("고객에게 줄 묶음").waitFor(); assert.equal(o.step, 3); { const y = await p.locator(".steps").evaluate((e) => e.getBoundingClientRect().top); assert.ok(y > 0 && y < 400, `단계 막대가 보이지 않음 ${y}`); } assert.deepEqual([o.test.total, o.test.runs, o.test.failed], [2, 1, 0]); await fits("give", true);
  // 묶음: 풀어서 실제로 실행해 본다
  { const [n, f] = await down1(() => btn("묶음 받기").click()); assert.equal(n, "지점별 매출 CSV 합치기.zip"); const l = names(f); assert.ok(["실행.bat", "사용법.txt", "테스트 결과.txt", "넣을파일/", "main.py", "run.py", "실행파일 만들기.bat"].every((x) => l.includes(x)), l.join()); assert.ok(!l.some((x) => x.startsWith("sample")));
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "u-")); execFileSync("python3", ["-m", "zipfile", "-e", f, d]); assert.ok(!fs.readdirSync(d).some((x) => x.endsWith(".txt") && /비밀고객/.test(fs.readFileSync(path.join(d, x), "utf8")))); fs.writeFileSync(path.join(d, "넣을파일/강남.csv"), "지점,금액\n강남,777\n"); execFileSync("python3", ["run.py"], { cwd: d }); const r = fs.readdirSync(path.join(d, "결과"))[0]; assert.ok(fs.readFileSync(path.join(d, "결과", r, "output/합계.csv"), "utf8").includes("777")); }
  await btn("납품 안내 문구").click(); assert.ok((await p.locator("dialog textarea").inputValue()).includes("샘플 2개로 실행해")); await p.screenshot({ path: `layout-check/d-${width}-msg.png` }); await p.locator("dialog[open]").getByRole("button", { name: "닫기" }).click();
  await btn("마켓에 올렸어요").click(); await p.getByRole("heading", { name: "정산 적기" }).waitFor(); assert.equal(o.step, 4); assert.ok(o.delivered_at);
  // 수정 요청: 횟수가 줄고, 같은 옵션이어도 다시 시험해야 한다. 다 쓰면 막힌다
  await p.locator(".steps button").nth(3).click(); await btn("수정 요청 받음").click(); await p.locator("textarea.code").waitFor(); assert.deepEqual([o.step, o.revisions, o.test], [1, 0, null]);
  await btn("이 설정으로 테스트 단계 가기").click(); await btn("샘플 2개 모두 테스트").click(); await btn("결과가 맞아요").click({ timeout: 60000 }); await p.getByText("약속한 수정을 모두 했어요").waitFor(); await btn("테스트로 되돌리기").click(); await btn("통과한 기록으로 납품 준비로").click(); await p.getByText("고객에게 줄 묶음").waitFor();
  // 파일 하나씩 처리하는 스크립트: 샘플마다 결과가 나온다. 끊기면 넘어가지 않는다. 멈출 수 있다
  Object.assign(o, { step: 2, script: "011", args: "sample/sales.csv -o output/report.xlsx --group-col 지점 --value-col 매출", test: null }); await p.goto(url); await p.getByText("고객 샘플 0개", { exact: true }).waitFor(); const many = [["가.csv", 1], ["나.csv", 2], ["다.csv", 3]].map(([n, v]) => csv(n, `날짜,지점,매출\n2026-11-01,강남,${v}\n`)); await input.setInputFiles([...many, csv("열이 다름.csv", "a,b\n1,2\n")]);
  await btn("샘플 4개 모두 테스트").click(); await btn("멈추기").click(); await p.getByText("테스트를 멈췄어요").waitFor(); assert.equal(await btn("납품 준비로").count(), 0); await btn("샘플 4개 모두 테스트").click(); await p.getByRole("heading", { name: /오류 없음 \d개/ }).waitFor({ timeout: 60000 }); await btn("다시 테스트").waitFor({ timeout: 60000 }); assert.equal(await p.locator(".res").count(), 4); await p.locator(".res summary").first().click(); await fits("each"); 
  await input.setInputFiles(many); await btn("샘플 3개 모두 테스트").click(); await btn("결과가 맞아요").waitFor({ timeout: 60000 }); { const [, f] = await down1(() => btn("결과 모두 받기").click()); assert.deepEqual(names(f), ["가.csv/output/report.xlsx", "나.csv/output/report.xlsx", "다.csv/output/report.xlsx"]); }
  down = true; await btn("결과가 맞아요").click(); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(o.step, 2); down = false; await btn("결과가 맞아요").click(); await p.getByText("고객에게 줄 묶음").waitFor(); assert.equal(o.test.runs, 3);
  // 정상으로 끝나도 건너뛴 파일이 있으면 알려 준다
  Object.assign(o, { step: 2, script: "001", args: "sample -o output/a.csv", test: null }); await p.goto(url); await input.setInputFiles([csv("가.csv", "지점,금액\n강남,1\n"), csv("나.csv", "점포,값\n부산,2\n")]); await btn("샘플 2개 모두 테스트").click(); await p.getByText(/건너뛴 파일이나 줄이 없는지/).waitFor({ timeout: 60000 }); assert.ok((await p.locator(".res .why").innerText()).includes("나.csv")); await fits("skip");
  // 짝이 있는 스크립트: 어느 파일을 어디에 쓸지 고른다
  Object.assign(o, { step: 2, script: "005", args: JSON.parse(fs.readFileSync("public/lib/005.json")).examples[0], test: null }); await p.goto(url); await input.setInputFiles([csv("1.csv", "a\n1\n"), csv("2.csv", "a\n1\n")]); await p.getByText("어느 파일을 어디에 쓸까요").waitFor(); const sel = p.locator(".detail select"); assert.deepEqual([await sel.nth(0).inputValue(), await sel.nth(1).inputValue()], ["1.csv", "2.csv"]); await sel.nth(0).selectOption("2.csv"); assert.deepEqual([await sel.nth(0).inputValue(), await sel.nth(1).inputValue()], ["2.csv", "1.csv"]); await fits("pair");
  // PC 전용: 직접 확인했다고 표시해야 넘어간다
  Object.assign(o, { step: 2, script: "020", args: "", test: null }); await p.goto(url); await p.getByText("내 PC에서 확인하는 스크립트예요").waitFor(); assert.ok(await btn("납품 준비로").isDisabled()); await p.getByLabel("고객 샘플로 실행했고").check(); await btn("납품 준비로").click(); await p.getByText("판매자 PC에서").waitFor(); assert.equal(o.test.how, "pc");
  assert.deepEqual(leaked, [], "고객 파일 내용이나 이름이 서버로 나감"); assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
await b.close();
