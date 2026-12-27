"use client";
import { useEffect, useSyncExternalStore } from "react";
import { sb, useAccount } from "./account";
import { newest } from "./args";
import type { Run, Runs } from "./args";

// 스크립트별 마지막 실행. 로그인하면 서버에, 로그인 전이거나 끊겼을 때는 이 기기에 두었다가 다음에 올린다.
type Box = { map: Runs; owner: string; ready: boolean };
const FIRST: Box = { map: {}, owner: "", ready: false };
let now = FIRST, seq = 0, at = 0;
const listeners = new Set<() => void>();
const put = (x: Partial<Box>) => { now = { ...now, ...x }; listeners.forEach((l) => l()); };
const key = (owner: string) => `jadongson.runs.${owner || "guest"}`;
const kept = (owner: string): Runs => { try { return JSON.parse(localStorage.getItem(key(owner)) ?? "{}") ?? {}; } catch { return {}; } };
const keep = (owner: string, m: Runs) => { try { if (Object.keys(m).length) localStorage.setItem(key(owner), JSON.stringify(m)); else localStorage.removeItem(key(owner)); } catch { /* 저장이 막힌 브라우저 */ } };

async function send(m: Runs): Promise<boolean> {
  const rows = Object.entries(m).map(([script, r]) => ({ script, ...r })); if (!rows.length) return true;
  try { return !(await (await sb()).from("hand_runs").upsert(rows, { onConflict: "owner,script" })).error; } catch { return false; }
}
async function load(owner: string) {
  const mine = ++seq; at = Date.now();
  if (owner !== now.owner) put({ map: {}, owner, ready: false });
  if (!owner) return put({ map: newest(kept(""), now.map), ready: true });
  const wait = newest(kept(""), kept(owner)); // 로그인 전에 실행한 것과 아직 못 올린 것
  const { data } = await (await sb()).from("hand_runs").select("script,result,ran_at").then((r) => r, () => ({ data: null }));
  if (mine !== seq || owner !== now.owner) return;
  const saved: Runs = Object.fromEntries(((data ?? []) as ({ script: string } & Run)[]).map(({ script, ...r }) => [script, r]));
  put({ map: newest(saved, wait, now.map), ready: true });
  if (!data) return;
  const fresh = Object.fromEntries(Object.entries(wait).filter(([n, r]) => newest(saved, { [n]: r })[n] === r));
  if (await send(fresh)) { keep("", {}); keep(owner, {}); }
}
/** 실행이 끝날 때마다. 화면에 먼저 표시하고, 저장에 실패하면 이 기기에 남긴다. */
export async function recordRun(n: string, result: Run["result"]) {
  const owner = now.owner, one: Runs = { [n]: { result, ran_at: new Date().toISOString() } };
  put({ map: { ...now.map, ...one } });
  if (!owner || !(await send(one))) keep(owner, newest(kept(owner), one));
}
/** 실행 기록 지우기. 서버에서 못 지우면 화면도 그대로 두고 false. */
export async function resetRuns(onlyError: boolean): Promise<boolean> {
  const owner = now.owner, left = (m: Runs): Runs => (onlyError ? Object.fromEntries(Object.entries(m).filter(([, r]) => r.result !== "error")) : {});
  if (owner) try { const q = (await sb()).from("hand_runs").delete().eq("owner", owner); if ((await (onlyError ? q.eq("result", "error") : q)).error) return false; } catch { return false; }
  if (owner !== now.owner) return true;
  seq++; for (const k of new Set([owner, ""])) keep(k, left(kept(k)));
  put({ map: left(now.map) }); return true;
}
export const clearRuns = () => { seq++; keep(now.owner, {}); keep("", {}); put({ ...FIRST }); };
export function useRuns() {
  const a = useAccount(), id = a.step === "in" ? a.me?.id ?? "" : "", wait = a.step === "wait";
  useEffect(() => {
    if (wait) return;
    const again = () => { if (document.visibilityState === "visible" && (!now.ready || now.owner !== id || Date.now() - at > 5000)) void load(id); };
    again(); document.addEventListener("visibilitychange", again); return () => document.removeEventListener("visibilitychange", again);
  }, [id, wait]);
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => now, () => FIRST);
}
