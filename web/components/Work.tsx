"use client";
import { useState } from "react";
import { byRun, findScripts } from "@/lib/args";
import { SCRIPTS, getBody, scriptOf } from "@/lib/library";
import type { Order } from "@/lib/order";
import { NET } from "@/lib/orders";
import { useRuns } from "@/lib/runs";
import { useTemplates } from "@/lib/templates";
import { Runner } from "./Runner";
import { Kind, Ran } from "./Templates";

export type Picked = { script: string; args: string; template: string | null };
/** 내 템플릿과 스크립트에서 하나를 고른다. 주문의 작업 단계와 상품이 함께 쓴다. */
export function Picker({ title, hint, pick, close }: { title: string; hint?: string; pick: (x: Picked) => Promise<boolean>; close?: () => void }) {
  const { list, load } = useTemplates(), { map } = useRuns(), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const choose = async (script: string, args?: string, template: string | null = null) => {
    setBusy(true); setErr(""); let a = args;
    if (a === undefined) try { a = (await getBody(script)).examples[0] ?? ""; } catch { setBusy(false); setErr(NET); return; }
    await pick({ script, args: a, template }); setBusy(false);
  };
  const w = q.trim().toLowerCase(), mine = list.filter((x) => `${x.name} ${x.note} ${scriptOf(x.script)?.title}`.toLowerCase().includes(w)).slice(0, w ? 5 : 8), found = w ? byRun(findScripts(SCRIPTS, q, "전체"), map) : [];
  return <section className="card g"><h2>{title}</h2>{hint && <p className="mut pre">{hint}</p>}
    <input type="search" aria-label="쓸 스크립트 찾기" placeholder="예: 엑셀 합치기, PDF" value={q} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} onChange={(e) => setQ(e.target.value)} />
    {err && <p className="error" role="alert">{err}</p>}
    {mine.length > 0 && <><h3>내 템플릿</h3><ul className="cards">{mine.map((x) => <li key={x.id}><button type="button" className="ord" disabled={busy} onClick={() => void choose(x.script, x.args, x.id)}><span><b>{x.name}</b><span className="chip-s violet">v{x.version}</span></span><span className="mut">{scriptOf(x.script)?.title}</span></button></li>)}</ul></>}
    {w ? <><h3>스크립트 {found.length}개</h3>{found.length ? <ul className="cards">{found.slice(0, 8).map((x) => <li key={x.n}><button type="button" className="ord" disabled={busy} onClick={() => void choose(x.n)}><span><b>{x.title}</b><Kind s={x} /></span><span className="mut">{x.n} · {x.desc}</span><Ran r={map[x.n]} /></button></li>)}</ul> : <p className="mut">맞는 스크립트가 없어요. 다른 말로 찾아 보세요.</p>}{found.length > 8 && <p className="mut">앞의 8개만 보여 줍니다. 낱말을 더 적으면 좁혀집니다.</p>}</>
      : <p className="mut">{load === "ok" && !list.length ? "아직 내 템플릿이 없어요. " : ""}낱말을 적으면 스크립트 {SCRIPTS.length}개에서 찾습니다.</p>}
    {close && <button type="button" className="btn" onClick={close}>바꾸지 않기</button>}</section>;
}

/** 주문의 '작업' 단계: 스크립트를 고르고 옵션을 맞춘다 */
export function Work({ o, edit }: { o: Order; edit: (x: Partial<Order>) => Promise<boolean> }) {
  const { list } = useTemplates(), [change, setChange] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const s = scriptOf(o.script), t = list.find((x) => x.id === o.template), now = o.step === 1;
  const save = async (x: Partial<Order>) => { setBusy(true); setMsg(""); const ok = await edit(x); setBusy(false); return ok; };
  if (!s || change) return <Picker title="어떤 스크립트로 만들까요" hint={o.request.slice(0, 200)} pick={async (x) => { const ok = await save(x); if (ok) setChange(false); return ok; }} close={s ? () => setChange(false) : undefined} />;
  return <>
    <section className="card g tight"><div className="row"><h2>{t?.name ?? s.title}</h2><Kind s={s} /></div><p className="mut">{t ? `내 템플릿 · ${s.n} ${s.title}` : `${s.n} · ${s.desc}`}</p>{now && <button className="btn" disabled={busy} onClick={() => setChange(true)}>다른 스크립트로 바꾸기</button>}</section>
    {msg && <p className="done" role="status">{msg}</p>}
    <Runner key={`${o.script}${o.template}`} n={s.n} keep={o.id} args={o.args} foot={(cmd) => now && <>
      {cmd !== o.args && <button className="btn" disabled={busy} onClick={() => void save({ args: cmd }).then((ok) => ok && setMsg("이 주문의 옵션을 저장했어요"))}>이 주문의 옵션으로 저장</button>}
      <button className="btn" disabled={busy} onClick={() => void save({ args: cmd, step: 2 })}>이 설정으로 테스트 단계 가기</button></>} />
  </>;
}
