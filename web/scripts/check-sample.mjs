// 예시 데이터를 넣고, 단계마다 눌러 보고, 지우는 것을 네 크기에서 확인한다. 서버는 가짜, 파이썬은 진짜로 돌린다.
// 사용: npm run build && npx next start  →  npm run check:sample   (인터넷이 막힌 곳에서는 PYODIDE_DIR)
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.argv[2] || "http://localhost:3000", dir = process.env.PYODIDE_DIR; fs.mkdirSync("layout-check", { recursive: true });
const env = { ...process.env, LC_ALL: "C.UTF-8" }; // 언어 설정이 없으면 한글 파일 이름이 download로 바뀐다
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH, env } : { env });
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "seller@example.com", app_metadata: { provider: "kakao" }, user_metadata: { name: "판매자" }, created_at: "2026-12-27T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 36000;
const session = JSON.stringify({ access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`, token_type: "bearer", expires_in: 36000, expires_at: exp, refresh_token: "r", user });
const day = (n, m = 0) => { const d = new Date(); if (m) d.setDate(15); d.setMonth(d.getMonth() - m); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
for (const width of [360, 390, 884, 1440]) {
  const db = { hand_orders: [], hand_products: [], hand_inquiries: [], hand_templates: [], hand_settings: [], hand_runs: [{ script: "150", result: "ok", ran_at: "2026-12-01T00:00:00+00:00" }] }; let breakAt = "", down = false, leaked = [];
  const ctx = await b.newContext({ viewport: { width, height: 900 }, }), p = await ctx.newPage(), errs = [], wide = width >= 820; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.route((u) => !u.href.startsWith(base) && !/^(blob|data):/.test(u.href), async (r) => {
    const q = r.request(), u = new URL(q.url()), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (u.hostname === "cdn.jsdelivr.net") return dir ? r.fulfill({ path: `${dir}/${u.pathname.split("/").pop()}`, headers: { "access-control-allow-origin": "*" } }) : r.continue();
    if (q.method() === "OPTIONS") return json({}); if (/비밀고객/.test(q.postData() ?? "")) leaked.push(u.pathname); if (down) return r.abort();
    const t = u.pathname.split("/").pop(); if (!db[t]) return json(user);
    const id = u.searchParams.get("id")?.slice(3), one = db[t].find((x) => x.id === id);
    if (q.method() === "GET") return json(db[t]);
    if (q.method() === "POST" && t === "hand_runs") { for (const x of q.postDataJSON()) db[t] = [...db[t].filter((y) => y.script !== x.script), x]; return json([], 201); }
    if (q.method() === "POST" && Array.isArray(q.postDataJSON())) { if (breakAt === t) return json({ message: "x" }, 500); db[t] = [...q.postDataJSON().map((x) => ({ created_at: new Date().toISOString(), ...x })), ...db[t]]; return json([], 201); }
    if (q.method() === "DELETE" && u.searchParams.get("sample")) { assert.equal(u.searchParams.get("sample"), "eq.true"); assert.equal(u.searchParams.get("owner"), `eq.${user.id}`); db[t] = db[t].filter((x) => !x.sample); return json([]); }
    if (q.method() === "POST") { const x = { version: 1, created_at: new Date().toISOString(), ...q.postDataJSON() }; db[t] = [x, ...db[t].filter((y) => y.id !== x.id)]; return json(x, 201); }
    if (q.method() === "DELETE" && t === "hand_runs") { assert.equal(u.searchParams.get("owner"), `eq.${user.id}`); db[t] = u.searchParams.get("result") ? db[t].filter((x) => x.result !== "error") : []; return json([]); }
    if (q.method() === "DELETE") { db[t] = db[t].filter((x) => x.id !== id); if (t === "hand_templates") db.hand_orders.forEach((o) => { if (o.template === id) o.template = null; }); return json([]); }
    if (!one) return json([]); const ch = q.postDataJSON(), next = { ...one, ...ch }; if ((next.script !== one.script || next.args !== one.args) && !("test" in ch)) next.test = null;
    if (next.state === "done" && !(next.step === 4 && next.fee !== null && next.minutes && next.settled_on && (next.currency === "KRW" || next.rate))) return json({ code: "23514", message: "hand_orders_settled" }, 400);
    if ((next.fee ?? 0) + next.cost + next.refund > next.amount) return json({ code: "23514", message: "hand_orders_deduct" }, 400);
    if (next.step > 2 && next.test?.failed !== 0) return json({ code: "23514", message: "hand_orders_tested" }, 400); Object.assign(one, next); return json([one]);
  });
  const fits = async (name, full = false) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll("main a:not(p a),main button,main summary,main input:not([type=radio],[type=checkbox]),main select")].filter((e) => e.offsetHeight && e.offsetHeight < 44).map((e) => e.textContent)]); assert.ok(w[0] <= w[1], `${name} 가로 넘침 ${w[0]}`); assert.deepEqual(w[2], [], `${name} 작은 버튼`); await p.screenshot({ path: `layout-check/s-${width}-${name}.png`, fullPage: full }); };
  const btn = (n) => p.getByRole("button", { name: n }), one = (n) => p.locator(".list .ord", { hasText: n });
  await ctx.addInitScript((s) => localStorage.setItem("jadongson.auth", s), session); db.hand_orders = [{ id: "90000000-0000-4000-8000-000000000000", title: "진짜 주문", market: "kmong", currency: "KRW", amount: 1000, due: day(9), step: 0, state: "open", checks: [], request: "", memo: "", script: null, args: "", template: null, test: null, revisions: 1, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null, sample: false, created_at: "2026-12-01T00:00:00Z" }];
  await p.goto(`${base}/me`); await p.getByRole("heading", { name: "예시 데이터" }).waitFor(); breakAt = "hand_orders"; await btn("예시 데이터 넣기").click(); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(db.hand_templates.length, 0, "중간에 끊기면 반쯤 남지 않는다"); breakAt = "";
  await btn("예시 데이터 넣기").click(); await btn("예시 주문 16건 지우기").waitFor(); assert.equal(db.hand_orders.length, 17); { const [d] = await Promise.all([p.waitForEvent("download"), btn("내려받기 (zip)").click()]); assert.match(d.suggestedFilename(), /^자동손 기록 \d{4}-\d\d-\d\d\.zip$/); await d.saveAs(`layout-check/export-${width}.zip`); } assert.deepEqual([db.hand_templates.length, db.hand_products.length, db.hand_inquiries.length], [2, 2, 4]); await fits("me", true);
  await p.goto(base); await p.getByText("예시 주문 16건이").waitFor(); await fits("home", true);
  await p.locator('nav a[href="/orders"]').click(); await one("진짜 주문").waitFor(); assert.equal(await p.locator(".list .ord").count(), 17); assert.ok(!(await one("진짜 주문").innerText()).includes("예시")); await fits("list", true);
  // 테스트: 파일이 없어도 예시 파일로 납품까지
  await one("지점별 매출 CSV").click(); await btn("예시 파일 넣기").click(); await btn("샘플 2개 모두 테스트").click(); await btn("결과가 맞아요").click({ timeout: 60000 }); await btn("마켓에 올렸어요").click(); await p.getByRole("heading", { name: "정산 적기" }).waitFor(); await btn(/지난 정산과 같은 비율로 채우기 \(20%\)/).waitFor(); await fits("settle");
  await p.goto(`${base}/revenue`); await p.getByText("끝난 주문 3건").waitFor(); assert.equal(await p.locator(".bars").nth(1).locator("li").count(), 6); await fits("revenue", true);
  await p.goto(`${base}/templates/mine`); await p.locator(".list .ord").nth(1).waitFor(); assert.ok((await p.locator(".list .ord").first().innerText()).includes("예시"));
  await p.goto(`${base}/orders`); await btn("예시 지우기").click(); await p.waitForFunction(() => document.querySelectorAll(".list .ord").length === 1); await one("진짜 주문").waitFor(); assert.deepEqual([db.hand_orders.length, db.hand_templates.length, db.hand_products.length, db.hand_inquiries.length], [1, 0, 0, 0]); assert.equal(await p.getByText("들어 있어요").count(), 0);
  // 주문이 하나도 없을 때는 목록에서도 넣을 수 있다
  db.hand_orders = []; await p.reload(); await btn("예시 데이터 넣기").click(); await p.locator(".list .ord").nth(15).waitFor();
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
await b.close();
