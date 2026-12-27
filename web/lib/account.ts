"use client";
import { useSyncExternalStore } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Market } from "./order";

// 공용 Supabase(다른 프로젝트와 로그인을 함께 쓴다). 공개 키는 화면에 드러나도 되는 값이고, 내 것만 보이게 막는 일은 DB 규칙(RLS)이 한다.
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vvnbwfkmjaxgwjfrrbvk.supabase.co";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_KEY || "sb_publishable_euxWhCbSijGQmKVjqc5imQ_sxpbcxJ_";
const AUTH = "jadongson.auth";

export type Settings = { market: Market; usd_rate: number; due_alert: boolean };
export type Me = { id: string; name: string; email: string; via: string };
/** step: wait 확인 중 / out 로그인 전 / in 로그인함 / offline 로그인은 했지만 서버와 연결이 안 됨 */
export type Account = { step: "wait" | "out" | "in" | "offline"; me: Me | null; settings: Settings };

export const DEFAULTS: Settings = { market: "kmong", usd_rate: 1400, due_alert: true };
const FIRST: Account = { step: "wait", me: null, settings: DEFAULTS };
let now = FIRST;
const listeners = new Set<() => void>();
const put = (x: Partial<Account>) => { now = { ...now, ...x }; listeners.forEach((l) => l()); };
export const useAccount = () => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => now, () => FIRST);

let client: Promise<SupabaseClient> | null = null, started = false;
/** 로그인 도구는 필요한 사람에게만 내려받는다 */
export const sb = () => (client ??= import("@supabase/supabase-js").then(({ createClient }) =>
  createClient(URL_, KEY, { auth: { flowType: "pkce", storageKey: AUTH, detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } })));

const VIA: Record<string, string> = { google: "구글", kakao: "카카오", "custom:naver": "네이버", email: "이메일" };
const toMe = (u: User): Me => {
  const m = u.user_metadata ?? {}, name = [m.name, m.nickname, m.full_name, m.preferred_username].find((x) => typeof x === "string" && x.trim());
  return { id: u.id, email: u.email ?? "", name: String(name ?? u.email?.split("@")[0] ?? "내 계정").slice(0, 30), via: VIA[u.app_metadata?.provider ?? ""] ?? "" };
};
const hadLogin = () => { try { return !!localStorage.getItem(AUTH); } catch { return false; } };

/** 앱을 켤 때 한 번. 로그인한 적이 없으면 아무것도 내려받지 않는다(force = 로그인 화면). */
export async function startAccount(force = false) {
  if (started) return;
  if (!hadLogin() && !force) return put({ step: "out" });
  started = true;
  try {
    const c = await sb();
    // 이 안에서 바로 서버를 부르면 서로 막히므로 다음 차례로 넘긴다
    c.auth.onAuthStateChange((_, session) => { const u = session?.user; setTimeout(() => void enter(u ? toMe(u) : null), 0); });
  } catch { started = false; client = null; put({ step: hadLogin() ? "offline" : "out" }); }
}
async function enter(me: Me | null) {
  if (!me) return put(hadLogin() ? { step: "offline", me: null } : { step: "out", me: null, settings: DEFAULTS });
  if (now.me?.id === me.id && now.step === "in") return;
  put({ me }); await load();
}
export async function load() {
  const me = now.me; if (!me) { if (!started) await startAccount(true); return; }
  const { data, error } = await (await sb()).from("hand_settings").select("market,usd_rate,due_alert").limit(1);
  if (now.me?.id !== me.id) return;
  if (error) return put({ step: "offline" });
  put({ step: "in", settings: data[0] ? { ...data[0], usd_rate: Number(data[0].usd_rate) } as Settings : DEFAULTS });
}
/** 기본값 저장. 실패하면 화면 값을 되돌린다. */
export async function saveSettings(change: Partial<Settings>): Promise<boolean> {
  const before = now.settings, next = { ...before, ...change };
  put({ settings: next });
  const { error } = await (await sb()).from("hand_settings").upsert({ ...next, owner: now.me?.id, updated_at: new Date().toISOString() });
  if (error) put({ settings: before });
  return !error;
}
export async function signOut() {
  await (await sb()).auth.signOut({ scope: "local" });
  put({ step: "out", me: null, settings: DEFAULTS });
}
/** 자동손에 저장한 상품, 문의, 주문, 템플릿, 실행 기록, 기본값만 지운다. 공용 로그인 계정은 다른 앱도 쓰므로 그대로 둔다. */
export async function eraseMine(): Promise<boolean> {
  const c = await sb(), owner = now.me?.id ?? "";
  for (const t of ["hand_inquiries", "hand_products", "hand_orders", "hand_templates", "hand_runs", "hand_settings"]) { const { error } = await c.from(t).delete().eq("owner", owner); if (error) return false; }
  put({ settings: DEFAULTS });
  return true;
}
