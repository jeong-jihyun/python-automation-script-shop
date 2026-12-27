// 상품 만들기 → 문의 → 견적 → 수락 → 주문까지 네 크기에서 눌러 본다. 서버는 가짜.
// 사용: npm run build && npx next start  →  npm run check:sell
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.argv[2] || "http://localhost:3000"; fs.mkdirSync("layout-check", { recursive: true });
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "seller@example.com", app_metadata: { provider: "kakao" }, user_metadata: { name: "판매자" }, created_at: "2026-12-27T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 36000;
const session = JSON.stringify({ access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`, token_type: "bearer", expires_in: 36000, expires_at: exp, refresh_token: "r", user });
const BASE = { hand_products: { script: null, args: "", sample: false }, hand_inquiries: { request: "", product: null, pack: "", amount: null, days: null, revisions: 1, state: "new", sample: false }, hand_orders: { step: 0, state: "open", checks: [], template: null, test: null, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null } };
const after = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
for (const width of [360, 390, 884, 1440]) {
  const db = { hand_orders: [], hand_products: [], hand_inquiries: [], hand_templates: [], hand_settings: [], hand_runs: [] }; let down = "";
  const ctx = await b.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), errs = [], wide = width >= 820; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.route((u) => !u.href.startsWith(base) && !/^(blob|data):/.test(u.href), async (r) => {
    const q = r.request(), u = new URL(q.url()), t = u.pathname.split("/").pop(), m = q.method(), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (m === "OPTIONS") return json({}); if (!db[t]) return json(user); if (down === `${m} ${t}`) return r.abort(); if (m === "GET") return json(db[t]);
    const id = u.searchParams.get("id")?.slice(3), one = db[t].find((x) => x.id === id);
    if (m === "POST") { const x = q.postDataJSON(), had = db[t].find((y) => y.id === x.id); if (had && /ignore-duplicates/.test(q.headers().prefer ?? "")) return json([], 201); const row = { ...BASE[t], created_at: new Date().toISOString(), ...had, ...x }; db[t] = [row, ...db[t].filter((y) => y.id !== x.id)]; return json(row, 201); }
    if (m === "DELETE") { db[t] = db[t].filter((x) => x.id !== id); if (t === "hand_products") db.hand_inquiries.forEach((x) => { if (x.product === id) x.product = null; }); return json([]); }
    if (!one) return json([]); const next = { ...one, ...q.postDataJSON() }; if (t === "hand_inquiries" && ["quoted", "won"].includes(next.state) && !(next.amount && next.days)) return json({ code: "23514" }, 400); Object.assign(one, next); return json([one]);
  });
  const fits = async (name, full = true) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll("main a:not(p a),main button,main input:not([type=radio],[type=checkbox]),main select,nav a")].filter((e) => e.offsetHeight && (e.offsetHeight < 44 || e.offsetWidth < 44)).map((e) => e.textContent)]); assert.ok(w[0] <= w[1], `${name} 가로 넘침 ${w[0]}`); assert.deepEqual(w[2], [], `${name} 작은 버튼`); await p.screenshot({ path: `layout-check/v-${width}-${name}.png`, fullPage: full }); };
  const btn = (n) => p.locator("main").getByRole("button", { name: n }), lab = (n) => p.getByLabel(n), nth = (n, i) => lab(n).nth(i), row = (n) => p.locator(".list .ord", { hasText: n });
  await ctx.addInitScript((s) => localStorage.setItem("jadongson.auth", s), session);
  await p.goto(base); await p.locator('nav a[href="/sell"]').click(); await p.getByText("아직 만든 상품이 없어요").waitFor(); await fits("empty");
  // 상품
  await p.getByRole("link", { name: "상품 만들기" }).click(); await btn("상품 저장").click(); await p.getByText("상품 이름을 적어 주세요").waitFor(); assert.ok(await lab("상품 이름").evaluate((e) => e === document.activeElement));
  await lab("상품 이름").fill("엑셀 합치기"); await lab("쓸 스크립트 찾기").fill("csv 합치기"); await lab("쓸 스크립트 찾기").press("Enter"); await btn(/001/).click(); await p.getByRole("heading", { name: "팔 스크립트" }).waitFor();
  await nth("가격 (원)", 0).fill("55,000"); await nth("작업 기간 (일)", 0).fill("2"); await nth(/포함되는 것/, 0).fill("합치기 1종\n사용법"); await nth("가격 (원)", 1).fill("120000"); await btn("상품 저장").click(); await p.getByText("1일부터 365일").waitFor(); await nth("작업 기간 (일)", 1).fill("4"); await fits("product-new");
  down = "POST hand_products"; await btn("상품 저장").click(); await p.getByText("저장하지 못했어요").waitFor(); down = ""; await btn("상품 저장").click(); await p.getByRole("link", { name: "이 상품으로 문의 적기" }).waitFor(); assert.equal(db.hand_products.length, 1); assert.equal(db.hand_products[0].script, "001"); assert.ok(db.hand_products[0].args); assert.equal(db.hand_products[0].packs.length, 2); await fits("product");
  // 문의: 적다가 새로 고쳐도 남고, 온 상품이 골라져 있다
  await p.getByRole("link", { name: "이 상품으로 문의 적기" }).click(); await p.waitForFunction(() => document.querySelector("form select")?.selectedOptions[0]?.textContent === "엑셀 합치기"); await lab("무엇을 원하나요").fill("매장 매출 합치기"); await p.reload(); await p.waitForFunction(() => document.querySelector("form input")?.value === "매장 매출 합치기"); await lab("고객 문의").fill("매장 12곳 파일을 합쳐 주세요"); await fits("ask-new"); await btn("저장하고 견적 만들기").click();
  await p.getByRole("heading", { name: "견적", exact: true }).waitFor(); await btn("견적 문구 만들기").click(); await p.getByText("금액을 숫자로 적어 주세요").waitFor(); await btn(/표준/).click(); assert.equal(await lab("금액 (원)").inputValue(), "120000"); await fits("quote");
  await btn("견적 문구 만들기").click(); const text = await lab("문구").inputValue(); assert.ok(text.includes("120,000원") && text.includes("4일")); await p.screenshot({ path: `layout-check/v-${width}-message.png` }); await p.getByRole("button", { name: "닫기" }).click(); await p.goto(base); await p.getByText("답장할 문의 1건").waitFor(); await fits("home"); await p.getByText("답장할 문의 1건").click();
  await row("매장 매출").click(); await btn("견적을 보냈어요").click(); await p.locator(".detail .chip-s", { hasText: "답 기다림" }).waitFor(); assert.equal(db.hand_inquiries[0].state, "quoted");
  // 수락: 문의 저장이 끊겨도 다시 누르면 주문은 하나
  down = "PATCH hand_inquiries"; await btn(/고객이 수락했어요/).click(); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(db.hand_orders.length, 1); down = ""; await btn(/고객이 수락했어요/).click(); await p.waitForURL(/\/orders\//); await p.locator(".detail h1", { hasText: "매장 매출 합치기" }).waitFor();
  assert.equal(db.hand_orders.length, 1); const o = db.hand_orders[0]; assert.deepEqual([o.amount, o.due, o.script, o.revisions, o.request], [120000, after(4), "001", 2, "매장 12곳 파일을 합쳐 주세요"]); assert.equal(o.id, db.hand_inquiries[0].id); await fits("order");
  // 요구 확인을 마치면 상품의 스크립트가 이미 골라져 있다
  for (const x of await p.locator(".ck.line input").all()) await x.check(); await btn("작업 시작").click(); await btn("다른 스크립트로 바꾸기").waitFor();
  await p.goto(`${base}/sell/asks`); await row("매장 매출").click(); await p.getByRole("link", { name: "주문 보기" }).waitFor(); await fits("won"); db.hand_orders = []; await p.reload(); await p.getByText("주문이 지워졌어요").waitFor();
  // 상품 없이, Fiverr
  if (!wide) await p.locator(".back").click(); await p.getByRole("link", { name: "문의 적기" }).click(); await lab("무엇을 원하나요").fill("Monthly report"); await p.getByText("Fiverr", { exact: true }).click(); await btn("저장하고 견적 만들기").click(); await lab("금액 (달러)").fill("60.5"); await lab("작업 기간 (일)").fill("3"); await btn("진행하지 않기로 했어요").click(); await btn("다시 견적 내기").click(); await btn("견적 문구 만들기").waitFor();
  // 상품을 지워도 문의는 남는다
  await p.goto(`${base}/sell`); await row("엑셀 합치기").click(); await p.getByRole("link", { name: "고치기" }).click(); await lab("상품 이름").fill("엑셀 합치기 2"); await btn("저장").click(); await p.locator(".detail h1", { hasText: "합치기 2" }).waitFor(); await btn("지우기").first().click(); await p.locator("dialog[open]").getByRole("button", { name: "지우기" }).click(); await p.getByText("아직 만든 상품이 없어요").waitFor(); assert.equal(db.hand_inquiries.length, 2);
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
await b.close();
