import test from "node:test";
import assert from "node:assert/strict";
import { addDays, askText, daysLeft, dueText, isDate, money, nextAction, readForm, search, sorted, status } from "../lib/order.ts";
import type { Form, Order } from "../lib/order.ts";
const T = "2026-12-27";
const mk = (x: Partial<Order> = {}): Order => ({ id: "1", title: "매출 엑셀 합치기", market: "kmong", currency: "KRW", amount: 90000, due: T, request: "", memo: "", step: 0, state: "open", checks: [], script: null, args: "", template: null, test: null, revisions: 1, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null, sample: false, created_at: "2026-12-01", ...x });
const f: Form = { revisions: "2", title: "합치기", market: "kmong", amount: "90,000", due: "2026-12-30", request: "", memo: "" };
test("날짜: 달과 해를 넘겨도 맞다", () => { assert.equal(daysLeft("2027-01-02", T), 6); assert.equal(addDays(T, 5), "2027-01-01"); assert.equal(isDate("2026-02-30"), false); assert.equal(isDate("2028-02-29"), true); });
test("마감 글자", () => { assert.deepEqual([-3, 0, 1, 2, 3].map((n) => dueText(mk({ due: addDays(T, n) }), T)!.text), ["3일 지남", "오늘 마감", "내일 마감", "2일 남음", "3일 남음"]); assert.equal(dueText(mk({ state: "hold" }), T), null); });
test("다음 할 일", () => { assert.equal(nextAction(mk({ checks: ["in", "out"] })), "실행할 PC, 샘플 파일 확인하기"); assert.equal(nextAction(mk({ checks: ["in", "out", "env", "smp"] })), "작업 시작하기"); assert.equal(nextAction(mk({ step: 1 })), "스크립트 고르기"); assert.equal(nextAction(mk({ step: 1, script: "001" })), "스크립트 설정하기"); });
test("빠진 것만 물어본다", () => { const t = askText(mk({ checks: ["in", "out", "env"] })); assert.match(t, /샘플 파일/); assert.doesNotMatch(t, /실행하실 PC/); });
test("순서: 진행 중을 마감 순으로, 멈춘 것은 뒤로", () => { assert.deepEqual(sorted([mk({ id: "a", due: "2026-12-30" }), mk({ id: "b", state: "rejected", due: "2026-12-01" }), mk({ id: "c", due: "2026-12-20" })]).map((o) => o.id), ["c", "a", "b"]); });
test("찾기와 상태", () => { const l = [mk({ id: "a" }), mk({ id: "b", market: "fiverr", title: "PDF 표", request: "견적서" }), mk({ id: "c", state: "hold" })]; assert.deepEqual(search(l, "fiverr 견적", "전체").map((o) => o.id), ["b"]); assert.deepEqual(search(l, "", "보류").map((o) => o.id), ["c"]); assert.equal(search(l, "", "요구 확인").length, 2); assert.equal(status(l[2]), "보류"); });
test("금액", () => { assert.equal(money(mk()), "90,000원"); assert.equal(money(mk({ currency: "USD", amount: 60.5 })), "$60.5"); });
test("등록 칸 검사", () => {
  assert.deepEqual(readForm(f, T), { errors: {}, draft: { title: "합치기", market: "kmong", currency: "KRW", amount: 90000, due: "2026-12-30", request: "", memo: "", revisions: 2 } });
  assert.deepEqual(Object.keys(readForm({ ...f, title: " ", amount: "", due: "2026-12-26" }, T).errors).sort(), ["amount", "due", "title"]);
  assert.ok(readForm({ ...f, amount: "90.5" }, T).errors.amount); assert.equal(readForm({ ...f, market: "fiverr", amount: "$60.50" }, T).draft.amount, 60.5);
  assert.deepEqual(readForm({ ...f, due: "2026-12-01" }, T, mk({ due: "2026-12-01" })).errors, {}); // 이미 지난 주문의 이름만 고치는 경우
});
