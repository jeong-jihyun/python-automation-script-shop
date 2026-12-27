"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { sb, useAccount } from "./account";
import { ymd } from "./order";
import { makeSample } from "./sample";
import type { Draft, Filter, Order } from "./order";

/** load 불러오는 중 / ok / error 연결 안 됨 */
type Box = { list: Order[]; load: "load" | "ok" | "error"; owner: string; q: string; filter: Filter };
const FIRST: Box = { list: [], load: "load", owner: "", q: "", filter: "전체" };
let now = FIRST;
const listeners = new Set<() => void>();
const put = (x: Partial<Box>) => { now = { ...now, ...x }; listeners.forEach((l) => l()); };
const COLS = "id,title,market,currency,amount,due,step,state,checks,request,memo,script,args,template,test,revisions,delivered_at,fee,cost,refund,minutes,rate,settled_on,sample,created_at";
const read = (r: Order): Order => ({ ...r, amount: Number(r.amount), cost: Number(r.cost), refund: Number(r.refund), fee: r.fee === null ? null : Number(r.fee), rate: r.rate === null ? null : Number(r.rate) });

let seq = 0;
export async function loadOrders(owner = now.owner) {
  const mine = ++seq;
  if (owner !== now.owner) put({ ...FIRST, owner });
  const { data, error } = await (await sb()).from("hand_orders").select(COLS).order("due").limit(2000).then((r) => r, () => ({ data: null, error: true }));
  if (mine !== seq || owner !== now.owner) return; // 그사이 다시 불렀거나 계정이 바뀜
  put(error || !data ? { load: "error" } : { list: (data as Order[]).map(read), load: "ok" });
}
/** 앱 전체에서 한 번. 로그인하면 불러오고, 다른 기기에서 고친 것이 보이게 화면으로 돌아올 때 다시 부른다. */
export function useOrdersSync() {
  const a = useAccount(), id = a.step === "in" ? a.me?.id ?? "" : "";
  useEffect(() => {
    if (a.step === "out") { seq++; put(FIRST); return; }
    if (!id) return;
    void loadOrders(id); let last = Date.now();
    const again = () => { if (document.visibilityState === "visible" && Date.now() - last > 5000) { last = Date.now(); void loadOrders(id); } };
    document.addEventListener("visibilitychange", again); addEventListener("focus", again); addEventListener("online", again);
    return () => { document.removeEventListener("visibilitychange", again); removeEventListener("focus", again); removeEventListener("online", again); };
  }, [id, a.step]);
}
export const setView = (x: Partial<Pick<Box, "q" | "filter">>) => put(x);
export const useOrders = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => now, () => FIRST);
/** 보는 사람 기기의 오늘. 처음 그릴 때는 빈 값이고, 화면으로 돌아오면 다시 센다. */
export function useToday() {
  const [t, set] = useState("");
  useEffect(() => { const f = () => set(ymd(new Date())); f(); const i = setInterval(f, 60000); addEventListener("focus", f); return () => { clearInterval(i); removeEventListener("focus", f); }; }, []);
  return t;
}

export const NET = "저장하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.";
export const why = (e: { code?: string; message?: string }) => /HAND_QUOTA/.test(e.message ?? "") ? "주문은 2,000건까지 저장할 수 있어요. 오래된 주문을 지워 주세요." : e.code === "23514" ? "적은 내용을 다시 확인해 주세요." : e.code === "42501" || /JWT/.test(e.message ?? "") ? "로그인이 끊겼어요. 다시 로그인해 주세요." : NET;
/** 번호를 미리 정해 보내므로, 끊겨서 다시 눌러도 같은 주문이 두 번 생기지 않는다 */
export async function addOrder(id: string, d: Draft): Promise<string> {
  seq++;
  try {
    const { data, error } = await (await sb()).from("hand_orders").upsert({ id, ...d }).select(COLS).single();
    if (error) return why(error);
    if (now.load !== "ok") { await loadOrders(); return ""; } // 목록을 다 받기 전에 등록했으면 전체를 다시 부른다
    put({ list: [...now.list.filter((o) => o.id !== id), read(data as Order)] }); return "";
  } catch { return NET; }
}
let line: Promise<unknown> = Promise.resolve(); // 빠르게 눌러도 누른 순서대로 저장한다
/** 화면을 먼저 바꾸고, 저장에 실패하면 바꾼 칸만 되돌린다. 성공하면 빈 글자.
 *  단계를 옮길 때는 저장된 뒤에 바꾼다. 먼저 바꾸면 끊겼을 때 테스트 결과 화면이 닫혀 사라진다. */
export async function editOrder(id: string, change: Partial<Order>): Promise<string> {
  const before = now.list.find((o) => o.id === id); if (!before) return "주문을 찾지 못했어요.";
  if (((change.script ?? before.script) !== before.script || (change.args ?? before.args) !== before.args) && !change.test) change = { ...change, test: null }; // 스크립트나 옵션이 바뀌면 앞의 테스트는 못 쓴다(DB도 같은 규칙)
  seq++;
  const set = (x: Partial<Order>) => put({ list: now.list.map((o) => (o.id === id ? { ...o, ...x } : o)) });
  const first = change.step === undefined; if (first) set(change);
  const undo = Object.fromEntries(Object.keys(change).map((k) => [k, before[k as keyof Order]])) as Partial<Order>;
  try {
    const send = line.then(async () => (await sb()).from("hand_orders").update(change).eq("id", id).select("id"));
    line = send.catch(() => {});
    const { data, error } = await send;
    if (error) { if (first) set(undo); return why(error); }
    if (!data.length) { put({ list: now.list.filter((o) => o.id !== id) }); return "다른 기기에서 지운 주문이에요."; }
    if (!first) set(change); return "";
  } catch { if (first) set(undo); return NET; }
}
export async function dropOrder(id: string): Promise<string> {
  seq++;
  try {
    const { error } = await (await sb()).from("hand_orders").delete().eq("id", id);
    if (error) return why(error);
    put({ list: now.list.filter((o) => o.id !== id) }); return "";
  } catch { return NET; }
}
/** 예시를 넣는다. 중간에 끊기면 넣던 것을 지워 반쯤 들어간 상태로 두지 않는다. */
export async function putSample(today: string, usd: number): Promise<string> {
  try {
    const c = await sb(), s = makeSample(today, usd), t = await c.from("hand_templates").insert(s.templates), o = t.error ? t : await c.from("hand_orders").insert(s.orders), p = o.error ? o : await c.from("hand_products").insert(s.products), q = p.error ? p : await c.from("hand_inquiries").insert(s.inquiries);
    if (q.error) { await wipeSample(); return why(q.error); }
    await loadOrders(); return "";
  } catch { return NET; }
}
const wipeSample = async () => { const c = await sb(), owner = now.owner; for (const t of ["hand_inquiries", "hand_products", "hand_orders", "hand_templates"]) { const { error } = await c.from(t).delete().eq("owner", owner).eq("sample", true); if (error) return error; } return null; };
export async function dropSample(): Promise<string> {
  try { const e = await wipeSample(); await loadOrders(); return e ? why(e) : ""; } catch { return NET; }
}
export const clearOrders = () => { seq++; put({ list: [] }); };
