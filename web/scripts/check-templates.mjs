// 스크립트 찾기, 실행, 멈춤, 내 파일, 내 템플릿, 주문 연결을 네 크기에서 눌러 본다. 서버는 가짜, 파이썬은 진짜로 돌린다.
// 사용: npm run build && npx next start  →  npm run check:templates   (인터넷이 막힌 곳에서는 PYODIDE_DIR)
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.argv[2] || "http://localhost:3000", dir = process.env.PYODIDE_DIR; fs.mkdirSync("layout-check", { recursive: true });
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "seller@example.com", app_metadata: { provider: "kakao" }, user_metadata: { name: "판매자" }, created_at: "2026-12-27T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 36000;
const session = JSON.stringify({ access_token: `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`, token_type: "bearer", expires_in: 36000, expires_at: exp, refresh_token: "r", user });
const order = { id: "20000000-0000-4000-8000-000000000000", title: "지점별 매출 CSV 합치기", market: "kmong", currency: "KRW", amount: 90000, due: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10), step: 1, state: "open", checks: ["in", "out", "env", "smp"], request: "지점 12곳의 11월 매출 CSV를 한 파일로 합쳐 주세요.", memo: "", script: null, args: "", template: null, test: null, revisions: 1, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null, sample: false, created_at: "2026-12-01T00:00:00Z" };
const csv = (name, text) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
for (const width of [360, 390, 884, 1440]) {
  const db = { hand_orders: [{ ...order }], hand_products: [], hand_inquiries: [], hand_templates: [], hand_settings: [], hand_runs: [{ script: "150", result: "ok", ran_at: "2026-12-01T00:00:00+00:00" }] }; let down = false, leaked = [];
  const ctx = await b.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), errs = [], wide = width >= 820; p.on("pageerror", (e) => errs.push(String(e)));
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
    if (!one) return json([]); Object.assign(one, q.postDataJSON()); return json([one]);
  });
  const fits = async (name, full = false) => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, [...document.querySelectorAll("main a:not(p a),main button,main summary,main input:not([type=radio],[type=checkbox]),main select")].filter((e) => e.offsetHeight && e.offsetHeight < 44).map((e) => e.textContent)]); assert.ok(w[0] <= w[1], `${name} 가로 넘침 ${w[0]}`); assert.deepEqual(w[2], [], `${name} 작은 버튼`); await p.screenshot({ path: `layout-check/t-${width}-${name}.png`, fullPage: full }); };
  const run = async () => { await p.getByRole("button", { name: "실행", exact: true }).click(); }, ended = () => p.getByRole("heading", { name: /^끝났어요/ }).waitFor({ timeout: 60000 });
  // 로그인 전에도 찾고 돌려 볼 수 있다
  await p.goto(`${base}/templates`); await p.locator(".ord").nth(29).waitFor(); assert.equal(await p.locator(".ord").count(), 30); await fits("list");
  await p.getByRole("button", { name: /더 보기/ }).click(); assert.equal(await p.locator(".ord").count(), 90);
  await p.locator(".ord").nth(60).scrollIntoViewIfNeeded(); const y = await p.evaluate(() => scrollY), name60 = await p.locator(".ord b").nth(60).innerText(); await p.locator(".ord").nth(60).click(); await p.locator(".detail h1", { hasText: name60 }).waitFor(); assert.ok(await p.evaluate(() => scrollY) < 5, "상세는 맨 위부터");
  if (!wide) { await p.locator(".back").click(); await p.locator(".ord").first().waitFor(); await p.waitForFunction((v) => Math.abs(scrollY - v) < 60, y); }
  await p.getByRole("button", { name: /^PC 전용/ }).click(); assert.equal(await p.locator(".ord").count(), 6); await p.locator(".ord").first().click(); await p.getByText("내 PC에서 실행해야 합니다").waitFor(); assert.equal(await p.getByRole("button", { name: "실행", exact: true }).count(), 0); await fits("pc"); if (!wide) await p.locator(".back").click();
  await p.fill("input[type=search]", "없는낱말"); await p.getByText("맞는 스크립트가 없어요").waitFor(); await p.getByRole("button", { name: "전체 보기" }).click();
  // 샘플 실행 → 표 미리 보기
  await p.goto(`${base}/templates/001`); await p.locator("textarea.code").waitFor(); assert.equal(await p.locator("textarea.code").inputValue(), "sample -o output/merged.csv"); await fits("script");
  await run(); await p.getByRole("button", { name: "멈추기" }).waitFor(); await ended(); await p.locator(".tb td").first().waitFor(); await fits("result", true);
  // 내 파일: 이름이 같아도, 서버로 나가지 않는다
  await p.setInputFiles("input[type=file]", [csv("비밀고객 1월.csv", "지점,금액\n강남,100\n"), csv("2월.csv", "지점,금액\n비밀고객,200\n")]); await p.getByText("고른 파일 2개").waitFor(); await p.getByText("내파일 -o output/merged.csv").waitFor(); await run(); await ended(); const cells = (await p.locator(".tb td").allInnerTexts()).join(" "); assert.ok(cells.includes("강남") && cells.includes("비밀고객") && cells.includes("200"), cells); await fits("mine");
  // 옵션 잘못, 따옴표
  await p.locator("textarea.code").fill("--없는옵션"); await run(); await p.getByRole("heading", { name: "실행 옵션을 확인해 주세요" }).waitFor({ timeout: 60000 }); await p.locator("textarea.code").fill("'sample"); await run(); await p.getByText("따옴표가 닫히지 않았어요").waitFor();
  // 멈추기: 준비 중에 끊고 다시 돌린다
  await p.goto(`${base}/templates/125`); await p.locator("textarea.code").waitFor(); await run(); await p.getByRole("button", { name: "멈추기" }).click(); await p.getByText("실행을 멈췄어요").waitFor(); await run(); await ended(); await p.locator("b", { hasText: "receipts.pdf" }).waitFor();
  await p.goto(`${base}/templates/137`); await p.locator("select").selectOption({ index: 1 }); await run(); await ended(); await p.locator("img.shot").first().waitFor(); assert.ok(await p.locator("img.shot").first().evaluate((i) => i.decode().then(() => i.naturalWidth > 0))); await fits("image");
  await p.getByText("코드 보기").click(); await p.locator("details[open] .codebox").waitFor(); await fits("code");
  // 실행 표시: 최근 순, 오류, 확인 필요. 새로 고쳐도 남는다
  const tops = (k) => p.locator(".list .ord").evaluateAll((l, k) => l.slice(0, k).map((e) => [e.querySelector(".mut").textContent.slice(0, 3), e.querySelector(".ran .chip-s")?.textContent ?? ""]), k);
  await p.goto(`${base}/templates`); await p.locator(".ran").first().waitFor(); assert.deepEqual(await tops(4), [["137", "실행함"], ["125", "실행함"], ["001", "오류 발생"], ["002", ""]]); await fits("ran");
  // 로그인 뒤: 기기에 있던 실행 기록이 계정으로 올라가고, 다른 기기 기록과 합쳐진다, 고치기, 복제, 끊김
  await p.evaluate((s) => localStorage.setItem("jadongson.auth", s), session); await p.goto(`${base}/templates`); await p.waitForFunction(() => document.querySelectorAll(".list .ran").length === 4); assert.deepEqual((await tops(4)).map((x) => x[0]), ["137", "125", "001", "150"]); await p.waitForFunction(() => !localStorage.getItem("jadongson.runs.guest")); assert.equal(db.hand_runs.length, 4); assert.equal(db.hand_runs.find((x) => x.script === "001").result, "error");
  // 기록 지우기: 끊기면 그대로, 오류만, 다른 화면에 다녀와도 지워진 채로
  await p.getByText("실행 4개 (오류 1개)").waitFor(); await p.getByRole("button", { name: "기록 지우기" }).click(); await p.screenshot({ path: `layout-check/t-${width}-reset.png` }); down = true; await p.getByRole("button", { name: "오류 1개만 지우기" }).click(); await p.getByText("지우지 못했어요").waitFor(); assert.equal(await p.locator(".list .ran").count(), 4); down = false; await p.getByRole("button", { name: "오류 1개만 지우기" }).click(); await p.getByText("오류 기록을 지웠어요").waitFor(); assert.deepEqual((await tops(4)).map((x) => x[0]), ["137", "125", "150", "001"]); assert.equal(db.hand_runs.length, 3); await p.reload(); await p.getByText("실행 3개").waitFor();
  await p.goto(`${base}/templates/mine`); await p.getByText("아직 저장한 템플릿이 없어요").waitFor(); await fits("none"); await p.goto(`${base}/templates/001`);
  await p.locator("textarea.code").fill("sample -o output/합계.csv"); await p.getByRole("button", { name: "내 템플릿으로 저장" }).click(); await p.locator("dialog input").fill(""); await p.locator("dialog").getByRole("button", { name: "저장", exact: true }).click(); await p.getByText("이름을 적어 주세요").waitFor(); await p.locator("dialog input").fill("지점 매출 합치기"); await p.locator("dialog textarea").fill("매달 초에 쓰는 옵션"); await p.screenshot({ path: `layout-check/t-${width}-save.png` });
  down = true; await p.locator("dialog").getByRole("button", { name: "저장", exact: true }).click(); await p.getByText("저장하지 못했어요").waitFor(); down = false; await p.locator("dialog").getByRole("button", { name: "저장", exact: true }).click(); await p.locator(".detail h1", { hasText: "지점 매출 합치기" }).waitFor(); assert.equal(db.hand_templates.length, 1); assert.equal(db.hand_templates[0].args, "sample -o output/합계.csv"); await fits("mytpl");
  await p.locator("textarea.code").fill("sample -o output/전체.csv"); await p.getByRole("button", { name: "바뀐 옵션 저장" }).click(); await p.getByText("v2로 저장했어요").waitFor(); assert.equal(db.hand_templates[0].version, 2); await p.reload(); await p.locator("textarea.code").waitFor(); assert.equal(await p.locator("textarea.code").inputValue(), "sample -o output/전체.csv");
  await p.getByRole("button", { name: "복제" }).click(); await p.locator("dialog[open]").getByRole("button", { name: "저장", exact: true }).click(); await p.locator(".detail h1", { hasText: "복사본" }).waitFor(); assert.equal(db.hand_templates.length, 2); await p.getByRole("button", { name: "지우기" }).click(); await p.locator("dialog[open] .danger").click(); await p.waitForURL("**/templates/mine"); assert.equal(db.hand_templates.length, 1); await p.locator(".ord", { hasText: "지점 매출 합치기" }).waitFor(); await fits("mylist");
  // 주문의 작업 단계: 스크립트에서 고르기 → 내 템플릿으로 바꾸기 → 테스트 단계
  await p.goto(`${base}/orders/${order.id}`); await p.getByText("어떤 스크립트로 만들까요").waitFor(); await fits("pick"); await p.getByLabel("쓸 스크립트 찾기").fill("엑셀"); await p.locator(".detail button.ord").nth(1).waitFor(); await fits("pick2"); await p.locator(".detail button.ord").last().click(); await p.getByRole("button", { name: "다른 스크립트로 바꾸기" }).click(); assert.ok(db.hand_orders[0].script && !db.hand_orders[0].template);
  await p.locator(".detail button.ord", { hasText: "지점 매출 합치기" }).click(); await p.locator("textarea.code").waitFor(); assert.equal(db.hand_orders[0].script, "001"); assert.equal(db.hand_orders[0].template, db.hand_templates[0].id); await fits("work");
  await p.locator("textarea.code").fill("sample -o output/11월.csv"); await p.getByRole("button", { name: "이 주문의 옵션으로 저장" }).click(); await p.getByText("이 주문의 옵션을 저장했어요").waitFor(); assert.equal(db.hand_orders[0].args, "sample -o output/11월.csv"); down = true; await run(); await ended(); await p.waitForFunction((k) => localStorage.getItem(k), `jadongson.runs.${user.id}`); down = false; await p.goto(`${base}/templates`); await p.waitForFunction((k) => !localStorage.getItem(k), `jadongson.runs.${user.id}`); assert.equal(db.hand_runs.find((x) => x.script === "001").result, "ok"); assert.deepEqual((await tops(1))[0], ["001", "실행함"]); await p.getByRole("button", { name: "기록 지우기" }).click(); await p.getByRole("button", { name: /모두 지우기/ }).click(); await p.getByText("모두 지웠어요").waitFor(); assert.equal(await p.locator(".list .ran").count(), 0); assert.equal(db.hand_runs.length, 0); assert.equal((await tops(1))[0][0], "001"); await p.goto(`${base}/orders/${order.id}`); await p.locator("textarea.code").waitFor();
  await p.getByRole("button", { name: "이 설정으로 테스트 단계 가기" }).click(); await p.getByText("고객 샘플 0개").waitFor(); assert.equal(db.hand_orders[0].step, 2); await p.getByRole("button", { name: "작업으로 되돌리기" }).click(); await p.locator("textarea.code").waitFor();
  await p.goto(`${base}/templates/mine/${db.hand_templates[0].id}`); await p.getByText("쓴 주문 1건", { exact: true }).waitFor(); await p.goto(`${base}/templates/mine/99999999-0000-4000-8000-000000000000`); await p.getByText("없는 템플릿이에요").waitFor();
  assert.deepEqual(leaked, [], "고객 파일 내용이 서버로 나감"); assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
await b.close();
