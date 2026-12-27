// 저장소의 SQL을 빈 Postgres에 차례로 넣고 권한과 규칙을 시험한다. 공용 Supabase는 건드리지 않는다.
// 사용: PGURL=postgresql://… npm run check:db   (비어 있는 시험용 DB)
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeSample } from "../lib/sample.ts";
const url = process.env.PGURL; if (!url || /supabase/.test(url)) throw new Error("PGURL에 비어 있는 시험용 DB 주소를 넣어 주세요");
const sql = (q) => execFileSync("psql", [url, "-XqAt", "-v", "ON_ERROR_STOP=1"], { input: q, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
const A = "aaaaaaaa-0000-4000-8000-000000000000", B = "bbbbbbbb-0000-4000-8000-000000000000";
const as = (id, q) => sql(`set role authenticated; select set_config('request.jwt.claims', '{"sub":"${id}"}', false) \\g /dev/null\n${q}`), no = (id, q, want) => { try { as(id, q); } catch (e) { assert.match(String(e.stderr), want, q); return; } assert.fail(`막혀야 하는데 됨: ${q}`); };
sql(`create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select (current_setting('request.jwt.claims', true)::json->>'sub')::uuid $$;
do $$ begin create role anon; exception when duplicate_object then null; end $$; do $$ begin create role authenticated; exception when duplicate_object then null; end $$; grant usage on schema auth, public to anon, authenticated; insert into auth.users values ('${A}'), ('${B}');`);
for (const f of fs.readdirSync("supabase").sort()) sql(fs.readFileSync(`supabase/${f}`, "utf8"));
const lit = (v) => `$j$${JSON.stringify(v)}$j$`, put = (t, rows) => { const k = Object.keys(rows[0]); return `insert into public.${t} (${k}) select ${k} from json_populate_recordset(null::public.${t}, ${lit(rows)});`; };
// 예시 데이터가 그대로 들어가고, 지울 때 예시만 지운다
const s = makeSample(new Date().toISOString().slice(0, 10), 1400); as(A, put("hand_templates", s.templates) + put("hand_orders", s.orders) + put("hand_products", s.products) + put("hand_inquiries", s.inquiries));
as(A, "insert into public.hand_orders (title, market, currency, amount, due) values ('실제 주문', 'kmong', 'KRW', 1000, current_date)");
assert.equal(as(A, "select count(*) from public.hand_orders"), String(s.orders.length + 1));
// 남의 것: 못 보고, 못 고치고, 못 지우고, 남의 이름으로 못 넣는다
sql(`insert into public.hand_runs (owner, script, result) values ('${A}', '001', 'ok'); insert into public.hand_settings (owner) values ('${A}')`);
for (const t of ["hand_orders", "hand_templates", "hand_runs", "hand_settings", "hand_products", "hand_inquiries"]) {
  assert.equal(as(B, `select count(*) from public.${t}`), "0", t); const had = sql(`select count(*) from public.${t}`); as(B, `delete from public.${t}`); assert.equal(sql(`select count(*) from public.${t}`), had, t);
  assert.throws(() => sql(`set role anon; select * from public.${t}`), /permission denied/);
}
as(B, "update public.hand_orders set title = '탈취'; update public.hand_runs set result = 'error'"); assert.equal(sql("select count(*) from public.hand_orders where title = '탈취'"), "0"); assert.equal(sql("select result from public.hand_runs"), "ok");
no(B, `insert into public.hand_runs (owner, script, result) values ('${A}', '002', 'ok')`, /row-level security/); no(B, `insert into public.hand_orders (owner, title, market, currency, amount, due) values ('${A}', 'x', 'kmong', 'KRW', 1, current_date)`, /row-level security/); no(A, `update public.hand_orders set owner = '${B}'`, /row-level security/);
// 순서: 확인 → 스크립트 → 테스트 통과 → 정산
const ID = "10000000-0000-4000-8000-000000000000", me = `id = '${ID}'`, set = (x) => `update public.hand_orders set ${x} where ${me}`; as(A, `insert into public.hand_orders (id, title, market, currency, amount, due) values ('${ID}', '순서', 'fiverr', 'USD', 100, current_date)`);
const get = (c) => as(A, `select ${c} from public.hand_orders where ${me}`);
no(A, set("step = 1"), /hand_orders_ready/); as(A, set("checks = array['in','out','env','smp'], step = 1")); no(A, set("step = 2"), /hand_orders_script/); as(A, set("script = '001', args = 'sample', step = 2"));
no(A, set("step = 3"), /hand_orders_tested/); no(A, set(`test = '{"failed":1}', step = 3`), /hand_orders_tested/); as(A, set(`test = '{"failed":0}', step = 3`)); no(A, set("args = 'other'"), /hand_orders_tested/);
as(A, set("step = 1, args = 'other'")); assert.equal(get("test is null"), "t", "옵션이 바뀌면 테스트 기록이 지워진다"); as(A, set(`test = '{"failed":0}', step = 4, delivered_at = now()`));
no(A, set("state = 'done'"), /hand_orders_settled/); no(A, set("fee = 20, minutes = 30, settled_on = current_date, state = 'done'"), /hand_orders_settled/); no(A, set("fee = 90, refund = 11"), /hand_orders_deduct/); no(A, set("fee = -1"), /check constraint/); as(A, set("fee = 20, minutes = 30, rate = 1400, settled_on = current_date, state = 'done'")); no(A, set("amount = 19"), /hand_orders_deduct/);
// 템플릿을 지워도 주문의 스크립트와 옵션은 남는다. 예시만 지운다
as(A, "delete from public.hand_templates where sample"); assert.equal(as(A, "select count(*) from public.hand_orders where sample and template is not null"), "0"); assert.equal(as(A, "select count(*) from public.hand_orders where sample and title like '지점별%' and script = '001'"), "1");
as(A, "delete from public.hand_orders where sample"); assert.equal(as(A, "select count(*) from public.hand_orders"), "2");
// 상품과 문의: 견적 없이 보냄·수락으로 못 가고, 남의 이름으로 못 넣고, 상품을 지워도 문의는 남는다
no(B, `insert into public.hand_products (owner, name, market, packs) values ('${A}', 'x', 'kmong', '[{}]')`, /row-level security/); no(B, `insert into public.hand_inquiries (owner, title, market) values ('${A}', 'x', 'kmong')`, /row-level security/);
no(A, "insert into public.hand_products (name, market, packs) values ('x', 'kmong', '[]')", /check constraint/); no(A, "insert into public.hand_products (name, market, packs) values ('x', 'kmong', '{}')", /check constraint|non-array/);
for (const st of ["quoted", "won"]) no(A, `update public.hand_inquiries set state = '${st}' where amount is null`, /hand_inquiries_quoted/); no(A, "update public.hand_inquiries set days = 0", /check constraint/);
as(A, "delete from public.hand_products"); assert.equal(as(A, "select count(*) || ',' || count(product) from public.hand_inquiries"), "4,0");
// 문의와 같은 id로 두 번 등록해도 주문은 하나고, 진행한 내용은 그대로다
const Q = as(A, "select id from public.hand_inquiries limit 1"), take = `insert into public.hand_orders (id, title, market, currency, amount, due, script) values ('${Q}', '수락', 'kmong', 'KRW', 5000, current_date, '001') on conflict (id) do nothing`; as(A, take); as(A, `update public.hand_orders set title = '진행 중' where id = '${Q}'`); as(A, take); assert.equal(as(A, `select title from public.hand_orders where id = '${Q}'`), "진행 중");
// 한도
no(A, "insert into public.hand_templates (name, script) select 'x', '001' from generate_series(1, 201)", /HAND_QUOTA/);
console.log("DB 규칙 통과");
