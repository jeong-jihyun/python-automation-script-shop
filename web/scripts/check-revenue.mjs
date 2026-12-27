// 정산 적기, 고치기, 수익 계산을 네 크기에서 눌러 본다. 서버는 가짜, 파이썬은 진짜로 돌린다.
// 사용: npm run build && npx next start  →  npm run check:revenue   (인터넷이 막힌 곳에서는 PYODIDE_DIR)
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
const mk = (id, title, x = {}) => ({ id: `${id}0000000-0000-4000-8000-000000000000`, title, market: "kmong", currency: "KRW", amount: 90000, due: day(-3), step: 4, state: "done", checks: ["in", "out", "env", "smp"], request: "요청", memo: "", script: "001", args: "sample", template: null, test: { at: "2026-12-27T00:00:00Z", how: "app", total: 2, runs: 1, failed: 0, kept: [] }, revisions: 1, delivered_at: "2026-12-27T00:00:00Z", fee: 18000, cost: 0, refund: 0, minutes: 72, rate: null, settled_on: day(0), sample: false, created_at: "2026-12-01T00:00:00Z", ...x });
const wait = { state: "open", fee: null, minutes: null, settled_on: null };
const seed = () => [mk(1, "지점별 매출 CSV 합치기", wait), mk(2, "Fiverr invoice PDF to Excel", { ...wait, market: "fiverr", currency: "USD", amount: 100, script: "012" }), mk(3, "월간 재고표 합치기", { amount: 150000, fee: 30000, minutes: 96, settled_on: day(0, 1) }), mk(4, "계약서 폴더 정리", { script: "003", amount: 90000, fee: 15600, minutes: 60, settled_on: day(0, 2) }), mk(5, "새로 받은 일", { ...wait, step: 0, checks: [], test: null, delivered_at: null, due: day(5), script: null })];
const csv = (name, text) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
for (const width of [360, 390, 884, 1440]) {
  const db = { hand_orders: seed(), hand_products: [], hand_inquiries: [], hand_templates: [], hand_settings: [], hand_runs: [{ script: "150", result: "ok", ran_at: "2026-12-01T00:00:00+00:00" }] }; let down = false, leaked = [];
  const ctx = await b.newContext({ viewport: { width, height: 900 }, }), p = await ctx.newPage(), errs = [], wide = width >= 820; p.on("pageerror", (e) => errs.push(String(e)));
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
    if (next.state === "done" && !(next.step === 4 && next.fee !== null && next.minutes && next.settled_on && (next.currency === "KRW" || next.rate))) return json({ code: "23514", message: "hand_orders_settled" }, 400);
    if ((next.fee ?? 0) + next.cost + next.refund > next.amount) return json({ code: "23514", message: "hand_orders_deduct" }, 400);
    if (next.step > 2 && next.test?.failed !== 0) return json({ code: "23514", message: "hand_orders_tested" }, 400); Object.assign(one, next); return json([one]);
  });
  const fits = async (name, full = false) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll("main a:not(p a),main button,main summary,main input:not([type=radio],[type=checkbox]),main select")].filter((e) => e.offsetHeight && e.offsetHeight < 44).map((e) => e.textContent)]); assert.ok(w[0] <= w[1], `${name} 가로 넘침 ${w[0]}`); assert.deepEqual(w[2], [], `${name} 작은 버튼`); await p.screenshot({ path: `layout-check/r-${width}-${name}.png`, fullPage: full }); };
  const btn = (n) => p.getByRole("button", { name: n }), of = (n) => db.hand_orders[n - 1], open = (n) => p.goto(`${base}/orders/${of(n).id}`), lines = () => p.locator(".two .card").first().locator(".kit li").evaluateAll((l) => Object.fromEntries(l.map((e) => [e.children[0].textContent, e.children[1].textContent]))), big = () => p.locator(".big").innerText();
  await p.goto(`${base}/revenue`); await p.getByText("로그인하면 폰과 PC에서").waitFor(); await ctx.addInitScript((s) => localStorage.setItem("jadongson.auth", s), session);
  // 홈: 납품한 주문보다 할 일이 먼저, 마감 지남으로 겁주지 않는다
  await p.goto(base); await p.locator(".next h2", { hasText: "새로 받은 일" }).waitFor(); assert.equal(await p.getByText(/이미 지난 주문/).count(), 0); assert.equal(await p.getByText(/일 지남/).count(), 0);
  // 수익: 이번 달은 비어 있고, 정산할 것을 알려 준다
  await p.locator('nav a[href="/revenue"]').click(); await p.getByText("정산을 적지 않은 주문이 2건").waitFor(); await p.getByText("이번 달에 정산한 주문이 없어요").waitFor(); await fits("none"); await btn("지난달").click(); assert.equal(await big(), "120,000원"); await btn("전체").click(); assert.equal(await big(), "194,400원");
  await p.getByRole("link", { name: "정산 적기" }).click(); await p.waitForURL("**/orders"); assert.equal(await p.locator(".list .ord").count(), 2); await p.locator(".list .ord", { hasText: "지점별" }).click();
  // 정산: 빈칸, 너무 큰 금액, 지난 비율로 채우기, 끊김
  await p.getByRole("heading", { name: "정산 적기" }).waitFor(); await fits("form"); await btn("저장하고 주문 끝내기").click(); await p.getByText("수수료를 숫자로 적어 주세요").waitFor(); await p.getByText("작업한 시간을 적어 주세요").waitFor(); await btn(/지난 정산과 같은 비율/).click(); assert.equal(await p.getByLabel(/마켓이 뗀 수수료/).inputValue(), "18000");
  await p.getByLabel(/환불한 금액/).fill("80000"); await p.getByLabel("작업 시간").fill("1"); await p.getByLabel("작업 분").fill("12"); await btn("저장하고 주문 끝내기").click(); await p.getByText("빼는 금액의 합이").waitFor(); await p.waitForFunction(() => document.activeElement?.getAttribute("aria-invalid") === "true"); await p.getByLabel(/환불한 금액/).fill(""); await p.getByText("예상 정산액 72,000원").waitFor(); await fits("filled");
  down = true; await btn("저장하고 주문 끝내기").click(); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(await p.getByLabel(/마켓이 뗀 수수료/).inputValue(), "18000"); down = false; await btn("저장하고 주문 끝내기").click(); await p.getByText("정산까지 끝난 주문이에요").waitFor(); assert.deepEqual([of(1).state, of(1).fee, of(1).minutes, of(1).rate], ["done", 18000, 72, null]); assert.equal(await big(), "72,000원"); await fits("done", true);
  await p.locator(".steps button").first().click(); await p.getByText("고객 요청").waitFor(); assert.equal(await p.getByRole("button", { name: "작업 시작" }).count(), 0); await p.locator(".steps button").nth(3).click(); await p.getByText("고객에게 줄 묶음").waitFor(); assert.equal(await btn("수정 요청 받음").count(), 0);
  // 달러 주문: 환율을 주문에 남긴다. 나중에 기본 환율이 바뀌어도 그대로
  await open(2); await p.getByLabel(/마켓이 뗀 수수료/).fill("20"); await p.getByLabel(/환전·지급/).fill("1.5"); await p.getByLabel("작업 시간").fill("0.5"); assert.equal(await p.getByLabel(/1달러를 몇 원으로/).inputValue(), "1400"); await p.getByLabel(/1달러를 몇 원으로/).fill("1433.33"); await btn("저장하고 주문 끝내기").click(); await p.getByText("정산까지 끝난 주문이에요").waitFor(); assert.deepEqual([of(2).fee, of(2).cost, of(2).minutes, of(2).rate], [20, 1.5, 30, 1433.33]); assert.equal(await big(), "112,516원");
  await p.getByRole("link", { name: "수익 보기" }).click(); await p.waitForURL("**/revenue"); await p.getByText("끝난 주문 2건").waitFor(); assert.equal(await big(), "184,516원"); const x = await lines(); assert.deepEqual([x["끝난 주문 2건"], x["마켓 수수료"], x["환전·지급 비용"], x["작업 시간"], x["시간당"]], ["233,333원", "-46,667원", "-2,150원", "1시간 42분", "108,539원"]); await p.getByText("크몽 72,000원 · Fiverr 112,516원").waitFor(); assert.equal(await p.locator(".bars").first().locator("li").count(), 2); await fits("month", true); await btn("전체").click(); await p.getByText("끝난 주문 4건").waitFor(); await fits("all", true);
  // 고치기, 다시 열기, 마켓 바꾸기 막기, 수수료보다 작은 금액 막기
  await p.locator(".done-order", { hasText: "지점별" }).click(); await btn("정산 고치기").click(); await p.getByLabel(/마켓이 뗀 수수료/).fill("9000"); await btn("고친 내용 저장").click(); await p.getByText("81,000원").first().waitFor(); assert.equal(of(1).fee, 9000);
  await p.getByRole("link", { name: "고치기", exact: true }).click(); await p.getByText("마켓을 바꿀 수 없어요").waitFor(); await p.getByLabel(/^금액/).fill("5000"); await btn("저장").click(); await p.getByText("수수료와 비용보다 커야 해요").waitFor(); await btn("취소").click();
  await btn("끝난 주문 다시 열기").click(); await p.getByRole("heading", { name: "정산 적기" }).waitFor(); assert.equal(of(1).state, "open"); assert.equal(await p.getByLabel(/마켓이 뗀 수수료/).inputValue(), "9000"); await p.locator(".steps button").nth(3).click(); await btn("수정 요청 받음").click(); await p.locator("textarea.code").waitFor(); assert.equal(of(1).step, 1);
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
await b.close();
