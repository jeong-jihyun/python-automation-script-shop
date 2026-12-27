// 로그인부터 저장, 로그아웃까지 눌러 본다. 실제 서버 대신 가짜 응답을 쓰므로 메일이 나가지 않는다.
// 사용: npm run build && npx next start  →  npm run check:flow
import { chromium } from "playwright";
import assert from "node:assert/strict";
const base = process.argv[2] || "http://localhost:3000";
const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated", role: "authenticated", email: "seller@example.com", app_metadata: { provider: "email" }, user_metadata: { name: "시험 판매자" }, created_at: "2026-12-27T00:00:00Z" };
const part = (x) => Buffer.from(JSON.stringify(x)).toString("base64url"), exp = Math.floor(Date.now() / 1000) + 3600;
const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: user.id, exp, role: "authenticated" })}.x`;
let row = null, down = false; const outside = [];
for (const width of [390, 884, 1440]) {
  row = null; const ctx = await b.newContext({ viewport: { width, height: 900 } }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(String(e)));
  await ctx.route((u) => !u.href.startsWith(base), async (r) => {
    const q = r.request(), u = new URL(q.url()), json = (d, status = 200) => r.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(d) });
    if (q.method() === "OPTIONS") return json({});
    if (down) return r.abort();
    if (u.pathname.endsWith("/authorize")) { outside.push(u.searchParams.get("provider") + " → " + u.searchParams.get("redirect_to")); return r.fulfill({ status: 200, contentType: "text/html", body: "ok" }); }
    if (u.pathname.endsWith("/otp")) return json({});
    if (u.pathname.endsWith("/verify")) return q.postDataJSON().token === "123456" ? json({ access_token: token, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user }) : json({ code: 403, error_code: "otp_expired", msg: "x" }, 403);
    if (u.pathname.endsWith("/user")) return json(user);
    if (u.pathname.endsWith("/hand_settings")) { if (q.method() === "GET") return json(row ? [row] : []); if (q.method() === "POST") row = [q.postDataJSON()].flat()[0]; if (q.method() === "DELETE") row = null; return r.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" } }); }
    return json(u.pathname.startsWith("/rest/") ? [] : {});
  });
  await p.goto(base + "/"); await p.getByText("로그인하면 폰과 PC").waitFor();
  await p.locator(".ask a").click(); await p.waitForURL("**/login");
  await p.fill("input[type=email]", user.email); await p.getByRole("button", { name: "인증번호 받기" }).click();
  await p.fill("input[inputmode=numeric]", "000000"); await p.getByText("번호가 맞지 않거나").waitFor();
  await p.screenshot({ path: `layout-check/flow-${width}-code.png` });
  await p.fill("input[inputmode=numeric]", "123456"); await p.getByText("시험 판매자님, 오늘 먼저 할 일").waitFor();
  await p.screenshot({ path: `layout-check/flow-${width}-home.png` });
  await p.locator('nav a[href="/me"]').click(); await p.selectOption("select", "fiverr"); await p.getByText("저장했어요").waitFor(); assert.equal(row.market, "fiverr");
  await p.fill("#rate", "0"); await p.press("#rate", "Enter"); await p.getByText("1부터 10,000").waitFor();
  await p.fill("#rate", "1,385.5"); await p.press("#rate", "Enter"); await p.getByText("저장했어요").waitFor(); assert.equal(row.usd_rate, 1385.5);
  await p.reload(); await p.waitForFunction(() => document.querySelector("select").value === "fiverr" && document.querySelector("#rate").value === "1385.5");
  await p.screenshot({ path: `layout-check/flow-${width}-me.png`, fullPage: true });
  down = true; await p.selectOption("select", "kmong"); await p.getByText("저장하지 못했어요").waitFor(); assert.equal(await p.inputValue("select"), "fiverr"); down = false;
  await p.getByRole("button", { name: "저장한 내용 지우기" }).click(); await p.locator("dialog .danger").click(); await p.getByText("저장한 내용을 지웠어요").waitFor(); assert.equal(row, null);
  await p.getByRole("button", { name: "로그아웃" }).click(); await p.locator(".ask").waitFor();
  for (const n of ["카카오", "네이버", "Google"]) { await p.goto(base + "/login"); await p.getByRole("button", { name: n }).click(); await p.waitForURL((u) => !u.href.startsWith(base)); }
  await p.goto(base + "/login?error=access_denied"); await p.getByText("로그인을 취소했어요").waitFor();
  assert.deepEqual(errs, []); console.log(width, "통과"); await ctx.close();
}
console.log([...new Set(outside)].join("\n")); await b.close();
