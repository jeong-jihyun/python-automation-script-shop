"use client";
import { useEffect, useSyncExternalStore } from "react";
import { sb, useAccount } from "./account";
import { NET, loadOrders, why } from "./orders";
import type { Inquiry, Product } from "./sell";
import { toOrder } from "./sell";

type Box = { products: Product[]; asks: Inquiry[]; load: "load" | "ok" | "error"; owner: string };
const FIRST: Box = { products: [], asks: [], load: "load", owner: "" };
let now = FIRST;
const listeners = new Set<() => void>();
const put = (x: Partial<Box>) => { now = { ...now, ...x }; listeners.forEach((l) => l()); };
const T = { products: { table: "hand_products", cols: "id,name,market,script,args,packs,sample,created_at" }, asks: { table: "hand_inquiries", cols: "id,title,market,request,product,pack,amount,days,revisions,state,sample,created_at" } } as const;
type Key = keyof typeof T; type Row<K extends Key> = Box[K][number];
const read = <K extends Key>(k: K, r: unknown) => (k === "asks" ? { ...(r as Inquiry), amount: (r as Inquiry).amount === null ? null : Number((r as Inquiry).amount) } : r) as Row<K>;
const say = (e: { code?: string; message?: string }, k: Key) => (/HAND_QUOTA/.test(e.message ?? "") ? k === "products" ? "상품은 100개까지 저장할 수 있어요. 안 파는 것을 지워 주세요." : "문의는 1,000건까지 저장할 수 있어요. 지난 문의를 지워 주세요." : why(e));

let seq = 0, at = 0;
export async function loadSells(owner = now.owner) {
  const mine = ++seq; at = Date.now();
  if (owner !== now.owner) put({ ...FIRST, owner });
  try {
    const c = await sb(), [p, q] = await Promise.all([c.from(T.products.table).select(T.products.cols).order("created_at", { ascending: false }), c.from(T.asks.table).select(T.asks.cols).order("created_at", { ascending: false })]);
    if (mine !== seq || owner !== now.owner) return;
    put(p.error || q.error ? { load: "error" } : { products: p.data as Product[], asks: q.data.map((x) => read("asks", x)), load: "ok" });
  } catch { if (mine === seq && owner === now.owner) put({ load: "error" }); }
}
export const clearSells = () => { seq++; put({ products: [], asks: [] }); };
/** 쓰는 화면에서 부른다. 로그인한 사람 것만 불러오고, 화면으로 돌아오면 다시 불러온다. */
export function useSells() {
  const a = useAccount(), id = a.step === "in" ? a.me?.id ?? "" : "";
  useEffect(() => {
    if (!id) return;
    const again = () => { if (document.visibilityState === "visible" && (now.owner !== id || Date.now() - at > 5000)) void loadSells(id); };
    again(); document.addEventListener("visibilitychange", again); addEventListener("online", again);
    return () => { document.removeEventListener("visibilitychange", again); removeEventListener("online", again); };
  }, [id]);
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => now, () => FIRST);
  return id && s.owner === id ? s : FIRST;
}
/** 번호를 미리 정해 보내므로, 끊겨서 다시 눌러도 같은 것이 두 번 생기지 않는다 */
export async function addRow<K extends Key>(k: K, row: Partial<Row<K>> & { id: string }): Promise<string> {
  seq++;
  try {
    const { data, error } = await (await sb()).from(T[k].table).upsert(row).select(T[k].cols).single();
    if (error) return say(error, k);
    if (now.load !== "ok") { await loadSells(); return ""; }
    put({ [k]: [read(k, data), ...now[k].filter((x) => x.id !== row.id)] }); return "";
  } catch { return NET; }
}
export async function editRow<K extends Key>(k: K, id: string, change: Partial<Row<K>>): Promise<string> {
  seq++;
  try {
    const { data, error } = await (await sb()).from(T[k].table).update(change as never).eq("id", id).select(T[k].cols);
    if (error) return say(error, k);
    put({ [k]: data.length ? now[k].map((x) => (x.id === id ? read(k, data[0]) : x)) : now[k].filter((x) => x.id !== id) });
    return data.length ? "" : "다른 기기에서 지웠어요.";
  } catch { return NET; }
}
export async function dropRow(k: Key, id: string): Promise<string> {
  seq++;
  try {
    const { error } = await (await sb()).from(T[k].table).delete().eq("id", id);
    if (error) return say(error, k);
    put({ [k]: now[k].filter((x) => x.id !== id), ...(k === "products" ? { asks: now.asks.map((q) => (q.product === id ? { ...q, product: null } : q)) } : {}) }); return "";
  } catch { return NET; }
}
/** 수락한 문의를 주문으로 등록한다. 주문이 이미 있으면 건드리지 않으므로, 중간에 끊겨 다시 눌러도 안전하다. */
export async function accept(q: Inquiry, v: Pick<Inquiry, "pack" | "revisions"> & { amount: number; days: number }, today: string): Promise<string> {
  try {
    const { error } = await (await sb()).from("hand_orders").upsert(toOrder(q, v, now.products.find((p) => p.id === q.product), today), { onConflict: "id", ignoreDuplicates: true });
    if (error) return why(error);
    const bad = await editRow("asks", q.id, { ...v, state: "won" }); if (bad) return bad;
    await loadOrders(); return "";
  } catch { return NET; }
}
