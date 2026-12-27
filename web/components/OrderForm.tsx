"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "@/lib/account";
import { MARKET, addDays, readForm } from "@/lib/order";
import type { Errors, Form, Market, Order } from "@/lib/order";
import { addOrder, editOrder, setView, useToday } from "@/lib/orders";
import { Ask } from "./Ask";

const KEEP = "jadongson.new"; // 적다 만 새 주문. 이 탭에서만 남고 등록하면 지운다.
const start = (o?: Order): Form => o ? { title: o.title, market: o.market, amount: String(o.amount), due: o.due, request: o.request, memo: o.memo, revisions: String(o.revisions) } : { revisions: "1", title: "", market: "kmong", amount: "", due: "", request: "", memo: "" };
export function OrderForm({ order }: { order?: Order }) {
  const a = useAccount(), today = useToday(), router = useRouter(), id = useRef("");
  const [f, setF] = useState<Form>(() => start(order)), [errs, setErrs] = useState<Errors>({}), [err, setErr] = useState(""), [busy, setBusy] = useState(false), ready = useRef(!!order), box = useRef<HTMLFormElement>(null);
  useEffect(() => { document.title = `${order ? "주문 고치기" : "새 주문"} | 자동손`; }, [order]);
  useEffect(() => { // 새 주문: 적다 만 것이 있으면 이어서, 없으면 기본 마켓과 3일 뒤 마감으로 시작
    if (ready.current || !today || a.step !== "in") return;
    ready.current = true; let old: Partial<Form> | null = null;
    try { old = JSON.parse(sessionStorage.getItem(KEEP) ?? "null"); } catch { /* 저장이 막힌 브라우저 */ }
    setF((x) => ({ ...x, market: a.settings.market, due: addDays(today, 3), ...old }));
  }, [today, a.step, a.settings.market]);
  const set = (x: Partial<Form>) => { const next = { ...f, ...x }; setF(next); setErrs((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in x)))); if (!order) try { sessionStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* 저장이 막힌 브라우저 */ } };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy || !today) return;
    const { draft, errors } = readForm(f, today, order); setErrs(errors); setErr("");
    if (Object.keys(errors).length) { setTimeout(() => box.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()); return; }
    setBusy(true); const to = order?.id ?? (id.current ||= crypto.randomUUID());
    const bad = order ? await editOrder(order.id, draft) : await addOrder(to, draft);
    setBusy(false); if (bad) return setErr(bad);
    if (!order) { try { sessionStorage.removeItem(KEEP); } catch { /* 저장이 막힌 브라우저 */ } setView({ q: "", filter: "전체" }); }
    router.replace(`/orders/${to}`);
  };
  const bad = (k: keyof Form) => ({ "aria-invalid": errs[k] ? true : undefined, "aria-describedby": errs[k] ? `e-${k}` : undefined }), note = (k: keyof Form) => errs[k] && <span className="err" id={`e-${k}`}>{errs[k]}</span>;
  if (a.step !== "in") return <div className="g phone"><h1>새 주문</h1><Ask /></div>;
  return (
    <form className="g form" ref={box} onSubmit={(e) => void submit(e)} noValidate>
      <h1>{order ? "주문 고치기" : "새 주문"}</h1>
      {err && <p className="error" role="alert">{err}</p>}
      <label className="f">주문 이름<input value={f.title} maxLength={100} placeholder="예: 월별 매출 엑셀 합치기" {...bad("title")} onChange={(e) => set({ title: e.target.value })} />{note("title")}</label>
      <fieldset><legend>마켓</legend><div className="seg">{(Object.keys(MARKET) as Market[]).map((m) => <label key={m}><input type="radio" name="market" checked={f.market === m} disabled={!!order && order.fee !== null} onChange={() => set({ market: m })} /><span>{MARKET[m]}</span></label>)}</div>{order && order.fee !== null && <p className="mut">정산을 적은 주문은 마켓을 바꿀 수 없어요.</p>}</fieldset>
      <div className="pair"><label className="f">금액 ({f.market === "fiverr" ? "달러" : "원"})<input inputMode="decimal" value={f.amount} placeholder={f.market === "fiverr" ? "60" : "90,000"} {...bad("amount")} onChange={(e) => set({ amount: e.target.value })} />{note("amount")}</label>
        <label className="f">마감 날짜<input type="date" value={f.due} {...bad("due")} onChange={(e) => set({ due: e.target.value })} />{note("due")}</label></div>
      <label className="f">고객 요청<textarea rows={5} value={f.request} placeholder="마켓 메시지 내용을 붙여 넣으세요. 연락처 같은 개인정보는 빼 주세요." {...bad("request")} onChange={(e) => set({ request: e.target.value })} />{note("request")}</label>
      <label className="f">{order ? "남은 수정 횟수" : "수정해 주기로 한 횟수"}<select value={f.revisions} onChange={(e) => set({ revisions: e.target.value })}>{[...new Set([0, 1, 2, 3, 5, 10, Number(f.revisions)])].sort((x, y) => x - y).map((n) => <option key={n} value={n}>{n ? `${n}회` : "없음"}</option>)}</select></label>
      <label className="f">내 메모 (선택)<textarea rows={2} value={f.memo} {...bad("memo")} onChange={(e) => set({ memo: e.target.value })} />{note("memo")}</label>
      <div className="acts"><button type="button" className="btn" onClick={() => router.push(order ? `/orders/${order.id}` : "/orders")}>취소</button><button className="btn p grow" disabled={busy}>{busy ? "저장하는 중" : order ? "저장" : "등록"}</button></div>
    </form>
  );
}
