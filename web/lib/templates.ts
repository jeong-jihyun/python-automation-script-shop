"use client";
import { useEffect, useSyncExternalStore } from "react";
import { sb, useAccount } from "./account";
import { NET, why } from "./orders";
import type { Kind } from "./args";

export type Template = { id: string; name: string; script: string; args: string; note: string; version: number; sample?: boolean; created_at: string };
type Box = { list: Template[]; load: "load" | "ok" | "error"; owner: string; q: string; kind: Kind; shown: number };
const FIRST: Box = { list: [], load: "load", owner: "", q: "", kind: "전체", shown: 30 };
let now = FIRST;
const listeners = new Set<() => void>();
const put = (x: Partial<Box>) => { now = { ...now, ...x }; listeners.forEach((l) => l()); };
const COLS = "id,name,script,args,note,version,sample,created_at", FULL = "내 템플릿은 200개까지 저장할 수 있어요. 안 쓰는 것을 지워 주세요.";
const say = (e: { code?: string; message?: string }) => (/HAND_QUOTA/.test(e.message ?? "") ? FULL : why(e));

let seq = 0, at = 0;
export async function loadTemplates(owner = now.owner) {
  const mine = ++seq; at = Date.now();
  if (owner !== now.owner) put({ list: [], load: "load", owner });
  const { data, error } = await (await sb()).from("hand_templates").select(COLS).order("created_at", { ascending: false }).then((r) => r, () => ({ data: null, error: true }));
  if (mine !== seq || owner !== now.owner) return;
  put(error || !data ? { load: "error" } : { list: data as Template[], load: "ok" });
}
export const setLib = (x: Partial<Pick<Box, "q" | "kind" | "shown">>) => put(x);
export const clearTemplates = () => { seq++; put({ list: [] }); };
/** 쓰는 화면에서 부른다. 로그인한 사람 것만 불러오고, 화면으로 돌아오면 다시 불러온다. */
export function useTemplates() {
  const a = useAccount(), id = a.step === "in" ? a.me?.id ?? "" : "";
  useEffect(() => {
    if (!id) return;
    const again = () => { if (document.visibilityState === "visible" && (now.owner !== id || Date.now() - at > 5000)) void loadTemplates(id); };
    again(); document.addEventListener("visibilitychange", again); addEventListener("online", again);
    return () => { document.removeEventListener("visibilitychange", again); removeEventListener("online", again); };
  }, [id]);
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => now, () => FIRST);
  return id && s.owner === id ? s : { ...s, list: [], load: "load" as const };
}
export async function addTemplate(t: Pick<Template, "id" | "name" | "script" | "args" | "note">): Promise<string> {
  seq++;
  try {
    const { data, error } = await (await sb()).from("hand_templates").upsert(t).select(COLS).single();
    if (error) return say(error);
    if (now.load !== "ok") { await loadTemplates(); return ""; }
    put({ list: [data as Template, ...now.list.filter((x) => x.id !== t.id)] }); return "";
  } catch { return NET; }
}
export async function editTemplate(id: string, change: Partial<Pick<Template, "name" | "args" | "note" | "version">>): Promise<string> {
  seq++;
  try {
    const { data, error } = await (await sb()).from("hand_templates").update(change).eq("id", id).select(COLS);
    if (error) return say(error);
    const t = (data as Template[])[0];
    put({ list: t ? now.list.map((x) => (x.id === id ? t : x)) : now.list.filter((x) => x.id !== id) });
    return t ? "" : "다른 기기에서 지운 템플릿이에요.";
  } catch { return NET; }
}
export async function dropTemplate(id: string): Promise<string> {
  seq++;
  try {
    const { error } = await (await sb()).from("hand_templates").delete().eq("id", id);
    if (error) return say(error);
    put({ list: now.list.filter((x) => x.id !== id) }); return "";
  } catch { return NET; }
}
