import assert from "node:assert/strict";
import { test } from "node:test";
import { csv, makeExport } from "../lib/export.ts";
import { makeSample } from "../lib/sample.ts";
import type { Order } from "../lib/order.ts";
const say = (b: Uint8Array) => new TextDecoder("utf-8", { ignoreBOM: true }).decode(b);
test("쉼표, 따옴표, 줄바꿈을 지키고 수식은 글자로 만든다", () => assert.equal(say(csv([['a,"b"', "두\n줄", "=HYPERLINK(1)", "-3", -3, null]])), '\ufeff"a,""b""","두\n줄",\'=HYPERLINK(1),\'-3,-3,\r\n'));
test("모든 기록이 네 파일에 담긴다", () => {
  const s = makeSample("2026-12-27", 1400), at = { created_at: "2026-12-27T03:00:00Z" }, f = Object.fromEntries(makeExport({ orders: s.orders.map((o) => ({ ...o, ...at })) as Order[], products: s.products.map((p) => ({ ...p, ...at })), asks: s.inquiries.map((q) => ({ ...q, ...at })), templates: s.templates.map((t) => ({ ...t, ...at })) }).map(([k, v]) => [k, say(v)]));
  assert.deepEqual(Object.keys(f), ["주문.csv", "상품.csv", "문의.csv", "내 템플릿.csv"]); for (const o of s.orders) assert.ok(f["주문.csv"].includes(o.title)); assert.ok(f["상품.csv"].includes("고급,250000,7,3")); assert.ok(f["문의.csv"].includes("답 기다림,Fiverr: 매출 엑셀 보고서 자동화,표준,120")); assert.equal(f["내 템플릿.csv"].trim().split("\r\n").length, 3);
});
