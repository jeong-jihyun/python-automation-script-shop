"use client";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useAccount } from "@/lib/account";
import { money } from "@/lib/order";
import type { Order } from "@/lib/order";
import { useOrders, useToday } from "@/lib/orders";
import { feeOf, inWon, lastFee, perHour, readSettle, startSettle, timeText, won } from "@/lib/revenue";
import type { SettleErrors, SettleForm } from "@/lib/revenue";

/** 주문의 '정산' 단계. 저장하면 주문이 끝나고 수익에 들어간다. 끝난 뒤에도 고칠 수 있다. */
export function Settle({ o, edit }: { o: Order; edit: (x: Partial<Order>) => Promise<boolean> }) {
  const today = useToday(), a = useAccount(), { list } = useOrders(), done = o.state === "done", usd = o.currency === "USD", unit = usd ? "달러" : "원";
  const [typed, setTyped] = useState<SettleForm | null>(null), [errs, setErrs] = useState<SettleErrors>({}), [busy, setBusy] = useState(false), [fix, setFix] = useState(false), box = useRef<HTMLFormElement>(null);
  const f = typed ?? startSettle(o, a.settings.usd_rate, today), ratio = lastFee(list, o);
  const set = (x: Partial<SettleForm>) => { setTyped((old) => ({ ...(old ?? startSettle(o, a.settings.usd_rate, today)), ...x })); setErrs({}); };
  if (done && !fix) {
    const x = inWon(o);
    return <><p className="done">정산까지 끝난 주문이에요.</p>
      <section className="card"><h2>예상 정산액</h2><p className="big">{won(x.net)}</p><ul className="kit"><li><span>주문 금액</span><b>{money(o)}</b></li><li><span>마켓 수수료</span><b>-{money({ ...o, amount: o.fee ?? 0 })}</b></li>{o.refund > 0 && <li><span>환불</span><b>-{money({ ...o, amount: o.refund })}</b></li>}{o.cost > 0 && <li><span>환전·지급 비용</span><b>-{money({ ...o, amount: o.cost })}</b></li>}{usd && <li><span>적용한 환율</span><b>1달러 {won(o.rate ?? 0)}</b></li>}<li><span>작업 시간</span><b>{timeText(x.minutes)}</b></li><li><span>시간당</span><b>{won(perHour(x))}</b></li><li><span>정산한 날</span><b>{o.settled_on?.replaceAll("-", ".")}</b></li></ul><p className="mut">세금은 빼지 않은 금액입니다.</p></section>
      <button className="btn" onClick={() => { setTyped(null); setErrs({}); setFix(true); }}>정산 고치기</button><Link className="btn" href="/revenue">수익 보기</Link>
      <button className="btn text" disabled={busy} onClick={() => { setBusy(true); void edit({ state: "open" }).finally(() => setBusy(false)); }}>끝난 주문 다시 열기</button></>;
  }
  if (!today) return null;
  const { errors, value } = readSettle(f, o, today), ok = !Object.keys(errors).length, now = ok ? inWon({ ...o, ...value }) : null;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy || !today) return; setErrs(errors);
    if (!ok) { setTimeout(() => box.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus()); return; }
    setBusy(true); const saved = await edit({ ...value, state: "done" }); setBusy(false); if (saved) { setTyped(null); setFix(false); }
  };
  const bad = (k: keyof SettleErrors, also?: boolean) => ({ "aria-invalid": errs[k] || also ? true : undefined }), note = (k: keyof SettleErrors) => errs[k] && <span className="err">{errs[k]}</span>, sum = !!errs.sum;
  return (
    <form ref={box} className="card g" noValidate onSubmit={(e) => void submit(e)}>
      <div className="row"><h2>{done ? "정산 고치기" : "정산 적기"}</h2><b>{money(o)}</b></div>
      <label className="f">마켓이 뗀 수수료 ({unit})<input inputMode="decimal" value={f.fee} placeholder="정산 내역에 나온 금액" {...bad("fee", sum)} onChange={(e) => set({ fee: e.target.value })} />{note("fee")}</label>
      {ratio !== null && ratio > 0 && !f.fee && <button type="button" className="btn" onClick={() => set({ fee: String(feeOf(o, ratio)) })}>지난 정산과 같은 비율로 채우기 ({(ratio * 100).toFixed(1).replace(".0", "")}%)</button>}
      <div className="pair"><label className="f">환전·지급 비용 ({unit}, 선택)<input inputMode="decimal" value={f.cost} placeholder="0" {...bad("cost", sum)} onChange={(e) => set({ cost: e.target.value })} />{note("cost")}</label>
        <label className="f">환불한 금액 ({unit}, 선택)<input inputMode="decimal" value={f.refund} placeholder="0" {...bad("refund", sum)} onChange={(e) => set({ refund: e.target.value })} />{note("refund")}</label></div>
      {note("sum")}
      <fieldset><legend>실제 작업 시간</legend><div className="hm"><label><input inputMode="decimal" aria-label="작업 시간" value={f.h} placeholder="0" {...bad("time")} onChange={(e) => set({ h: e.target.value })} /> 시간</label><label><input inputMode="numeric" aria-label="작업 분" value={f.m} placeholder="0" {...bad("time")} onChange={(e) => set({ m: e.target.value })} /> 분</label></div>{note("time")}</fieldset>
      <div className="pair">{usd && <label className="f">1달러를 몇 원으로 계산할까요<input inputMode="decimal" value={f.rate} {...bad("rate")} onChange={(e) => set({ rate: e.target.value })} />{note("rate")}</label>}
        <label className="f">정산한 날<input type="date" value={f.day} max={today} {...bad("day")} onChange={(e) => set({ day: e.target.value })} />{note("day")}</label></div>
      {now && <p className="done">예상 정산액 <b>{won(now.net)}</b> · 시간당 {won(perHour(now))}</p>}
      <div className="acts">{done && <button type="button" className="btn" onClick={() => setFix(false)}>취소</button>}<button className="btn p grow" disabled={busy}>{busy ? "저장하는 중" : done ? "고친 내용 저장" : "저장하고 주문 끝내기"}</button></div>
    </form>
  );
}
