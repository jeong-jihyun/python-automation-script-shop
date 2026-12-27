import assert from "node:assert/strict";
import { test } from "node:test";
import type { Order } from "../lib/order.ts";
import { byDue, dueText, readForm } from "../lib/order.ts";
import { byWork, feeOf, inPeriod, inWon, lastFee, monthOf, months, perHour, readSettle, startSettle, timeText, total } from "../lib/revenue.ts";
const T = "2027-01-15";
const mk = (x: Partial<Order> = {}): Order => ({ id: "1", title: "합치기", market: "kmong", currency: "KRW", amount: 90000, due: "2026-12-20", request: "", memo: "", step: 4, state: "done", checks: [], script: "001", args: "", template: null, test: null, revisions: 1, delivered_at: null, fee: 18000, cost: 0, refund: 0, minutes: 72, rate: null, settled_on: "2027-01-10", sample: false, created_at: "2026-12-01", ...x });
const usd = (x: Partial<Order> = {}) => mk({ market: "fiverr", currency: "USD", amount: 60.5, fee: 12.1, cost: 1.33, refund: 0, rate: 1433.33, minutes: 90, ...x });

test("원으로 바꾼 값의 합이 꼭 맞는다", () => {
  assert.deepEqual(inWon(mk()), { gross: 90000, fee: 18000, refund: 0, cost: 0, net: 72000, minutes: 72 }); assert.equal(perHour(inWon(mk())), 60000);
  const x = inWon(usd()); assert.deepEqual([x.gross, x.fee, x.cost, x.net], [86716, 17343, 1906, 67467]);
  const t = total([mk(), usd(), usd({ amount: 33.33, fee: 6.67 }), mk({ refund: 90000, fee: 0 })]); assert.equal(t.gross - t.fee - t.refund - t.cost, t.net); assert.equal(perHour({ net: 5, minutes: 0 }), 0);
});
test("정산 칸 검사", () => {
  const f = { fee: "18,000", cost: "", refund: "", h: "1", m: "12", rate: "1400", day: "2027-01-10" }, e = (x: object, o = mk()) => Object.keys(readSettle({ ...f, ...x }, o, T).errors);
  assert.deepEqual(readSettle(f, mk(), T), { errors: {}, value: { fee: 18000, cost: 0, refund: 0, minutes: 72, rate: null, settled_on: "2027-01-10" } });
  assert.deepEqual(e({ fee: "" }), ["fee"]); assert.deepEqual(e({ fee: "-1" }), ["fee"]); assert.deepEqual(e({ fee: "0" }), []); assert.deepEqual(e({ fee: "10.5" }), ["fee"]); assert.deepEqual(e({ cost: "abc" }), ["cost"]);
  assert.deepEqual(e({ refund: "80000" }), ["sum"]); assert.deepEqual(e({ refund: "72000" }), []); assert.deepEqual(e({ h: "", m: "" }), ["time"]); assert.deepEqual(e({ h: "1.5", m: "" }), []); assert.equal(readSettle({ ...f, h: "1.5", m: "" }, mk(), T).value.minutes, 90);
  assert.deepEqual(e({ day: "2027-01-16" }), ["day"]); assert.deepEqual(e({ rate: "" }), []); assert.deepEqual(e({ rate: "", fee: "10" }, usd()), ["rate"]);
  assert.deepEqual(readSettle({ ...startSettle(usd(), 1400, T) }, usd(), T), { errors: {}, value: { fee: 12.1, cost: 1.33, refund: 0, minutes: 90, rate: 1433.33, settled_on: "2027-01-10" } });
});
test("기간과 달", () => {
  assert.equal(monthOf(T, 1), "2026-12"); assert.ok(inPeriod(mk(), "이번 달", T)); assert.ok(inPeriod(mk({ settled_on: "2026-12-31" }), "지난달", T)); assert.ok(!inPeriod(mk({ settled_on: "2026-12-31" }), "이번 달", T)); assert.ok(!inPeriod(mk({ state: "open" }), "전체", T));
  assert.deepEqual(months([mk(), mk({ settled_on: "2026-08-01" }), mk({ settled_on: "2026-07-31" })], T).map((x) => [x.month, x.count]), [["2026-08", 1], ["2026-09", 0], ["2026-10", 0], ["2026-11", 0], ["2026-12", 0], ["2027-01", 1]]);
});
test("시간당 큰 순, 지난 비율, 시간 글자", () => {
  assert.deepEqual(byWork([mk(), mk({ script: "002", minutes: 30 }), mk({ minutes: 200 })], (o) => o.script!).map((x) => [x.name, x.count, x.hour]), [["002", 1, 144000], ["001", 2, 31765]]);
  assert.equal(lastFee([mk({ id: "a" }), mk({ id: "b", fee: 9000, settled_on: "2027-01-12" }), usd({ id: "c" })], mk({ id: "z" })), 0.1); assert.equal(lastFee([], mk()), null); assert.equal(feeOf({ amount: 33.33, currency: "USD" }, 0.2), 6.67);
  assert.deepEqual([5, 60, 72, 0, 60000].map(timeText), ["5분", "1시간", "1시간 12분", "0분", "1,000시간"]);
});
test("납품한 주문은 마감을 재촉하지 않는다", () => {
  const w = mk({ state: "open", due: "2027-01-01" }), n = mk({ id: "2", state: "open", step: 1, due: "2027-01-20" }); assert.equal(dueText(w, T), null); assert.deepEqual([w, n].sort(byDue).map((o) => o.id), ["2", "1"]);
  const f = { title: "x", market: "kmong" as const, amount: "10000", due: "2026-12-20", request: "", memo: "", revisions: "1" }; assert.ok(readForm(f, T, mk()).errors.amount); assert.ok(!readForm({ ...f, amount: "18000" }, T, mk()).errors.amount);
});
