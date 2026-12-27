import assert from "node:assert/strict";
import { test } from "node:test";
import { fromPack, quoteText, readProduct, readQuote, sortAsks, startProduct, startQuote, toOrder } from "../lib/sell.ts";
import type { Inquiry, Product } from "../lib/sell.ts";
import { makeSample } from "../lib/sample.ts";
const p: Product = { id: "p", name: "합치기", market: "kmong", script: "001", args: "sample -o out.csv", packs: [{ name: "기본", price: 55000, days: 2, revisions: 1, items: "합치기\n- 사용법" }, { name: "고급", price: 250000, days: 7, revisions: 0, items: "" }], sample: false, created_at: "2026-12-01" };
const q: Inquiry = { id: "q", title: "매출 합치기", market: "kmong", request: "합쳐 주세요", product: "p", pack: "", amount: null, days: null, revisions: 1, state: "new", sample: false, created_at: "2026-12-01" };
test("상품: 첫 패키지는 필수, 나머지는 비우면 뺀다", () => {
  const f = startProduct(undefined, "kmong"); assert.deepEqual(Object.keys(readProduct(f).errors), ["name", "price0", "days0"]);
  f.name = " 합치기 "; f.packs[0] = { price: "55,000원", days: "2", revisions: "1", items: "" }; const r = readProduct(f); assert.deepEqual(r.errors, {}); assert.equal(r.value.name, "합치기"); assert.deepEqual(r.value.packs, [{ name: "기본", price: 55000, days: 2, revisions: 1, items: "" }]);
  f.packs[2] = { price: "10.5", days: "", revisions: "3", items: "" }; assert.deepEqual(Object.keys(readProduct(f).errors), ["price2", "days2"]); f.market = "fiverr"; assert.deepEqual(Object.keys(readProduct(f).errors), ["days2"]);
});
test("고친 상품은 빈 패키지 자리를 지킨다", () => { const f = startProduct(p, "fiverr"); assert.equal(f.market, "kmong"); assert.equal(f.packs[1].price, ""); assert.equal(f.packs[2].price, "250000"); assert.deepEqual(readProduct(f).value.packs, p.packs); });
test("견적: 패키지로 채우고, 문구에 금액과 포함 항목이 나온다", () => {
  assert.deepEqual(Object.keys(readQuote(startQuote(q), "kmong").errors), ["amount", "days"]); for (const d of ["0", "1.5", "366", "x"]) assert.ok(readQuote({ ...fromPack(p.packs[0]), days: d }, "kmong").errors.days, d);
  const v = readQuote(fromPack(p.packs[0]), "kmong").value, t = quoteText(q, v, p); for (const x of ["55,000원", "2일", "1회", "- 합치기\n- 사용법", "크몽"]) assert.ok(t.includes(x), x);
  assert.ok(quoteText({ ...q, market: "fiverr" }, { ...v, amount: 60, revisions: 0 }).includes("$60")); assert.ok(!quoteText(q, v).includes("포함되는 것"));
});
test("수락하면 같은 번호의 주문이 되고 스크립트와 마감이 이어진다", () => {
  const o = toOrder(q, { amount: 55000, days: 7, revisions: 2 }, p, "2026-12-27"); assert.deepEqual([o.id, o.due, o.script, o.args, o.currency, o.revisions, o.request], ["q", "2027-01-03", "001", p.args, "KRW", 2, "합쳐 주세요"]); assert.equal(toOrder({ ...q, market: "fiverr" }, { amount: 5, days: 1, revisions: 0 }, undefined, "2026-12-27").currency, "USD");
});
test("답장할 문의가 먼저다", () => assert.deepEqual(sortAsks([{ ...q, id: "a", state: "won" }, { ...q, id: "b", state: "quoted" }, { ...q, id: "c" }, { ...q, id: "d", created_at: "2026-12-05" }]).map((x) => x.id), ["d", "c", "b", "a"]));
test("예시 상품과 문의가 규칙에 맞는다", () => { const s = makeSample("2026-12-27", 1400); for (const x of s.products) assert.deepEqual(readProduct(startProduct({ ...x, created_at: "" }, "kmong")), { errors: {}, value: { name: x.name, market: x.market, packs: x.packs } }); for (const x of s.inquiries) { assert.ok(x.sample && (x.state !== "quoted" || (x.amount && x.days))); const m = s.products.find((y) => y.id === x.product); assert.ok(!m || m.market === x.market); } });
