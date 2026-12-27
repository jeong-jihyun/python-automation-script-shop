// 주문을 등록하고 확인하고 고치고 지우는 흐름을 네 크기에서 눌러 본다. 서버는 가짜라 실제 자료를 건드리지 않는다.
// 사용: npm run build && npx next start  →  npm run check:orders
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.argv[2] || "http://localhost:3000"; fs.mkdirSync("layout-check", { recursive: true });
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "seller@example.com", app_metadata: { provider: "kakao" }, user_metadata: { name: "판매자" }, created_at: "2026-12-27T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 36000;
const session = { access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`, token_type: "bearer", expires_in: 36000, expires_at: exp, refresh_token: "r", user };
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ALL = ["in", "out", "env", "smp"], mk = (id, title, market, amount, due, step, x = {}) => ({ id: `${id}0000000-0000-4000-8000-000000000000`, title, market, currency: market === "fiverr" ? "USD" : "KRW", amount, due: day(due), step, state: "open", checks: ALL, request: "", memo: "", script: null, args: "", template: null, test: null, revisions: 1, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null, sample: false, created_at: `2026-12-0${id}T00:00:00Z`, ...x });
const seed = () => [
  mk(1, "지점별 매출 엑셀 합치기", "kmong", 90000, 0, 1, { request: "지점 120곳에서 온 11월 매출 엑셀을 한 파일로 합쳐 주세요." }),
  mk(2, "견적서 PDF에서 표 꺼내기", "fiverr", 60, 1, 0, { checks: ["in", "out"], request: "견적서 PDF 표를 엑셀로 옮기고 싶어요.\n샘플은 오늘 보낼게요.", memo: "재주문 고객" }),
  mk(3, "사진 파일 이름을 촬영 날짜와 현장 이름과 담당자 이름 규칙에 맞춰 한꺼번에 바꾸는 프로그램", "kmong", 1250000, 3, 0, { checks: [] }),
  mk(4, "거래처 CSV 글자 깨짐 수정", "kmong", 50000, -2, 0, { checks: ALL }),
  mk(5, "쇼핑몰 자동 로그인 수집", "kmong", 150000, 5, 0, { checks: [], state: "rejected" }),
];
for (const width of [360, 390, 884, 1440]) {
  let db = seed(), down = false, posts = 0;
  const ctx = await b.newContext({ viewport: { width, height: 900 }, permissions: ["clipboard-read", "clipboard-write"] }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem("t")) { localStorage.setItem("jadongson.auth", s); sessionStorage.setItem("t", "1"); } }, JSON.stringify(session));
  await ctx.route((u) => !u.href.startsWith(base), async (r) => {
    const q = r.request(), u = new URL(q.url()), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (q.method() === "OPTIONS") return json({}); if (down) return r.abort();
    if (!u.pathname.endsWith("/hand_orders")) return json(u.pathname.startsWith("/rest/") ? [] : user);
    const id = u.searchParams.get("id")?.slice(3), i = db.findIndex((o) => o.id === id);
    if (q.method() === "GET") return json(db);
    if (q.method() === "POST") { posts++; const o = { step: 0, state: "open", checks: [], created_at: new Date().toISOString(), ...q.postDataJSON() }; db = [...db.filter((x) => x.id !== o.id), o]; return json(o, 201); }
    if (q.method() === "DELETE") { db = db.filter((o) => o.id !== id); return json([]); }
    if (i < 0) return json([]); const next = { ...db[i], ...q.postDataJSON() };
    if (next.step > 0 && !ALL.every((c) => next.checks.includes(c))) return json({ code: "23514", message: "hand_orders_ready" }, 400);
    db[i] = next; return json([{ id }]);
  });
  const fits = async (name) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll("main a,main button,main input:not([type=radio],[type=checkbox]),main select")].filter((e) => e.offsetHeight && e.offsetHeight < 44).map((e) => e.textContent)]); assert.ok(w[0] <= w[1], `${name} 가로 넘침`); assert.deepEqual(w[2], [], `${name} 작은 버튼`); await p.screenshot({ path: `layout-check/o-${width}-${name}.png` }); };
  const wide = width >= 820, list = async () => { if (!wide) { await p.locator(".back").click(); await p.waitForURL("**/orders"); } }, dbOf = (id) => db.find((o) => o.id.startsWith(id));
  await p.goto(base); await p.getByText("3건").waitFor(); await p.getByText("2일 지남").first().waitFor(); assert.equal(await p.locator(".next h2").innerText(), "거래처 CSV 글자 깨짐 수정"); await fits("home");
  assert.deepEqual(await p.locator(".stats b").allInnerTexts(), ["4", "2", "0"]);
  // 목록: 찾기, 상태
  await p.locator('nav a[href="/orders"]').click(); await p.locator(".ord").nth(4).waitFor(); await fits("list");
  await p.fill("input[type=search]", "fiverr 견적"); assert.equal(await p.locator(".ord").count(), 1); await p.fill("input[type=search]", "없는말"); await p.getByText("맞는 주문이 없어요").waitFor(); await p.getByRole("button", { name: "전체 보기" }).click();
  await p.getByRole("button", { name: /^거절/ }).click(); assert.equal(await p.locator(".ord").count(), 1); await p.getByRole("button", { name: /^전체/ }).click();
  // 상세: 체크, 문구, 작업 시작
  await p.locator(".ord", { hasText: "견적서" }).click(); await p.getByText("2가지를 더 확인하면").waitFor(); await fits("detail");
  await p.getByRole("button", { name: "빠진 것 물어보는 문구" }).click(); const t = await p.locator("dialog textarea").inputValue(); assert.ok(t.includes("샘플 파일") && !t.includes("결과 파일")); await p.screenshot({ path: `layout-check/o-${width}-ask.png` });
  await p.locator("dialog").getByRole("button", { name: "복사" }).click(); await p.getByText("복사했어요").waitFor(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), t); await p.locator("dialog[open]").getByRole("button", { name: "닫기" }).click();
  await p.getByLabel("실행할 PC").check(); await p.getByLabel("샘플 파일").check(); await p.getByRole("button", { name: "작업 시작" }).click(); await p.getByText("어떤 스크립트로 만들까요").waitFor(); assert.equal(dbOf("2").step, 1); await fits("started");
  await p.locator(".steps button").first().click(); await p.getByRole("button", { name: "요구 확인으로 되돌리기" }).click(); await p.getByRole("button", { name: "작업 시작" }).waitFor();
  // 끊겼을 때: 되돌리고 알려 준다
  down = true; await p.getByLabel("샘플 파일").uncheck(); await p.getByText("저장하지 못했어요").waitFor(); assert.ok(await p.getByLabel("샘플 파일").isChecked()); down = false;
  // 멈춤, 거절
  await p.getByRole("button", { name: "잠시 멈춤" }).click(); await p.getByRole("button", { name: "다시 진행" }).click(); await p.getByRole("button", { name: "받을 수 없는 요청" }).click(); await p.locator("dialog[open] textarea").waitFor(); await p.locator("dialog[open]").getByRole("button", { name: "닫기" }).click(); await p.getByRole("button", { name: "거절 취소" }).click(); await p.locator(".steps").waitFor(); assert.equal(dbOf("2").state, "open");
  // 새 주문: 검사, 적다 만 것 이어 쓰기, 끊김, 등록
  await p.locator('a[href="/orders/new"]:visible').first().click(); await p.waitForFunction(() => document.querySelector("input[type=date]")?.value); await p.getByRole("button", { name: "등록", exact: true }).click(); await p.getByText("주문 이름을 적어 주세요").waitFor(); await p.getByText("금액을 숫자로").waitFor(); await fits("form");
  await p.getByLabel("주문 이름").fill("월별 재고표 합치기"); await p.getByText("Fiverr", { exact: true }).last().click(); await p.getByLabel("금액 (달러)").fill("75.5"); await p.reload(); await p.waitForFunction(() => document.querySelector(".form input")?.value === "월별 재고표 합치기");
  down = true; await p.getByRole("button", { name: "등록", exact: true }).click(); await p.getByText("저장하지 못했어요").waitFor(); down = false; await p.getByRole("button", { name: "등록", exact: true }).dblclick();
  await p.locator(".detail h1", { hasText: "월별 재고표 합치기" }).waitFor(); assert.equal(posts, 1); const made = db.at(-1); assert.deepEqual([made.amount, made.currency, made.due], [75.5, "USD", day(3)]);
  // 고치기, 새로 고침, 지우기
  await p.getByRole("link", { name: "고치기" }).click(); await p.getByLabel("주문 이름").fill("재고표 합치기"); await p.getByRole("button", { name: "저장", exact: true }).click(); await p.locator(".detail h1", { hasText: /^재고표/ }).waitFor(); await p.reload(); await p.locator(".detail h1", { hasText: /^재고표/ }).waitFor();
  await p.getByRole("button", { name: "지우기" }).click(); await p.locator("dialog[open] .danger").click(); await p.waitForURL("**/orders"); assert.equal(db.length, 5);
  if (wide) await p.locator(".detail h1").waitFor(); else await p.locator(".ord").first().waitFor();
  // 다른 기기에서 지운 주문
  await p.goto(`${base}/orders/99999999-0000-4000-8000-000000000000`); await p.getByText("없는 주문이에요").waitFor(); await list();
  db = []; await p.reload(); await p.getByText("아직 등록한 주문이 없어요").waitFor(); await fits("empty"); down = true; await p.reload(); await p.getByText(/불러오지 못했어요|연결하지 못했어요/).first().waitFor();
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
await b.close();
