import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { planTest, split } from "../lib/args.ts";
import { STEPS } from "../lib/order.ts";
import { inPeriod, inWon } from "../lib/revenue.ts";
import { makeSample } from "../lib/sample.ts";
import type { Order } from "../lib/order.ts";
test("예시 데이터는 DB 규칙을 지키고 모든 단계가 있다", () => {
  for (const today of ["2026-12-27", "2027-01-01", "2027-03-31", "2028-02-29"]) {
    const { orders, templates } = makeSample(today, 1400), l = orders as Order[]; assert.equal(new Set([...orders, ...templates].map((x) => x.id)).size, orders.length + templates.length);
    for (const o of l) {
      assert.ok(o.sample); assert.ok(o.step === 0 || o.checks.length === 4, o.title); assert.ok(o.step < 2 || o.script, o.title); assert.ok(o.step < 3 || o.test?.failed === 0, o.title); assert.ok((o.fee ?? 0) + o.cost + o.refund <= o.amount); assert.equal(o.currency, o.market === "fiverr" ? "USD" : "KRW");
      if (o.state === "done") { assert.ok(o.step === 4 && o.fee !== null && o.minutes && o.settled_on && o.settled_on <= today && (o.currency === "KRW" || o.rate), o.title); assert.ok(inWon(o).net > 0); }
      assert.ok(!o.template || templates.some((t) => t.id === o.template));
      if (o.script) { const b = JSON.parse(fs.readFileSync(`public/lib/${o.script}.json`, "utf8")), w = split(o.args)!, f = b.files.map(([k]: [string]) => k).filter((k: string) => w.some((x) => k === x || k.startsWith(`${x}/`))).map((k: string) => k.split("/").pop()); assert.equal(planTest(o.args, f)?.runs.length, 1, o.title); assert.deepEqual(planTest(o.args, f)?.kept, []); }
    }
    for (const i of STEPS.keys()) assert.ok(l.some((o) => o.state === "open" && o.step === i), STEPS[i]); for (const s of ["hold", "rejected", "done"]) assert.ok(l.some((o) => o.state === s)); assert.equal(l.filter((o) => inPeriod(o, "이번 달", today)).length, 3); assert.equal(l.filter((o) => inPeriod(o, "지난달", today)).length, 2);
  }
});
