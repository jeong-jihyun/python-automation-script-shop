"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CHECKS, MARKET, REJECT, STEPS, askText, missing, money } from "@/lib/order";
import type { Check, Order } from "@/lib/order";
import { dropOrder, editOrder, useOrders, useToday } from "@/lib/orders";
import { useAccount } from "@/lib/account";
import { Icon } from "./icons";
import { Due, Status } from "./Orders";
import { Work } from "./Work";

const Back = () => <Link className="btn text back" href="/orders"><Icon name="back" />주문 목록</Link>;
export function OrderDetail({ id }: { id: string }) {
  const { list, load } = useOrders(), a = useAccount(), o = list.find((x) => x.id === id);
  if (o) return <Detail key={o.id} o={o} />;
  if (a.step !== "in") return <Back />;
  return <><Back /><p className="empty" role="status">{load === "load" ? "주문을 불러오고 있어요." : load === "error" ? "주문을 불러오지 못했어요. 목록에서 다시 불러와 주세요." : "없는 주문이에요. 다른 기기에서 지웠을 수 있어요."}</p></>;
}

function Detail({ o }: { o: Order }) {
  const today = useToday(), router = useRouter(), [see, setSee] = useState(o.step), [err, setErr] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), del = useRef<HTMLDialogElement>(null);
  useEffect(() => setSee(o.step), [o.step]);
  useEffect(() => { document.title = `${o.title} | 자동손`; }, [o.title]);
  const edit = async (x: Partial<Order>) => { setErr(""); const e = await editOrder(o.id, x); setErr(e); return !e; };
  const toggle = (c: Check) => void edit({ checks: o.checks.includes(c) ? o.checks.filter((x) => x !== c) : [...o.checks, c] });
  const remove = async () => { setBusy(true); const e = await dropOrder(o.id); setBusy(false); del.current?.close(); if (e) setErr(e); else router.replace("/orders"); };
  const left = missing(o), open = o.state === "open";
  return (
    <>
      <Back />
      <div className="g tight"><div className="tags"><Status o={o} /><Due o={o} today={today} /></div><h1>{o.title}</h1><p className="mut">{MARKET[o.market]} · {money(o)} · {Number(o.due.slice(5, 7))}월 {Number(o.due.slice(8))}일 마감</p></div>
      {err && <p className="error" role="alert">{err}</p>}
      {o.state === "hold" && <section className="ask"><p><b>잠시 멈춘 주문이에요.</b> 홈의 할 일에는 나오지 않습니다.</p><button className="btn" onClick={() => void edit({ state: "open" })}>다시 진행</button></section>}
      {o.state === "rejected" && <section className="ask warn"><p><b>받지 않기로 한 주문이에요.</b> 마켓에서도 취소나 거절을 처리해 주세요.</p><span className="acts"><button className="btn" onClick={() => setMsg(REJECT)}>거절 문구</button><button className="btn" onClick={() => void edit({ state: "open" })}>거절 취소</button></span></section>}
      {open && <div className="steps" role="group" aria-label="진행 단계">{STEPS.map((s, i) => <button key={s} className={i < o.step ? "past" : i === o.step ? "cur" : ""} aria-pressed={i === see} onClick={() => setSee(i)}>{s}</button>)}</div>}
      {(!open || see === 0) ? <>
        <section className="card g tight"><h2>고객 요청</h2><p className="pre">{o.request || <span className="mut">적어 둔 요청이 없어요.</span>}</p></section>
        <section className="card"><h2>시작 전에 확인할 것</h2>{CHECKS.map((c) => <label key={c.id} className="ck line"><input type="checkbox" checked={o.checks.includes(c.id)} disabled={!open || o.step > 0} onChange={() => toggle(c.id)} /><span>{c.label}</span></label>)}</section>
        {open && o.step === 0 && <>
          {left.length > 0 && <button className="btn" onClick={() => setMsg(askText(o))}><Icon name="copy" />빠진 것 물어보는 문구</button>}
          <button className="btn p" disabled={left.length > 0} onClick={() => void edit({ step: 1 })}>{left.length ? `${left.length}가지를 더 확인하면 시작할 수 있어요` : "작업 시작"}</button>
          <button className="btn text" onClick={() => { void edit({ state: "rejected" }); setMsg(REJECT); }}>받을 수 없는 요청이에요</button></>}
        {open && o.step === 1 && <button className="btn" onClick={() => void edit({ step: 0 })}>요구 확인으로 되돌리기</button>}
      </> : see === 1 && o.step > 0 ? <Work o={o} edit={edit} /> : <section className="card soon"><span className="ic"><Icon name={see === 1 ? "templates" : see === 4 ? "revenue" : "orders"} /></span><h2>{["", "스크립트를 골라 설정합니다", "고객 샘플 전부로 돌려 봅니다", "고객에게 줄 묶음을 만듭니다", "수수료와 작업 시간을 적습니다"][see]}</h2>{see === 1 ? <p className="mut">요구 확인을 마치면 열립니다</p> : <p className="tag">{[0, 0, 4, 4, 5][see]}단계 개발에서 열립니다</p>}</section>}
      {open && o.step === 2 && see === 2 && <button className="btn" onClick={() => void edit({ step: 1 })}>작업으로 되돌리기</button>}
      {o.memo && <section className="card g tight"><h2>내 메모</h2><p className="pre">{o.memo}</p></section>}
      <div className="acts end"><Link className="btn" href={`/orders/${o.id}/edit`}>고치기</Link>{open && <button className="btn" onClick={() => void edit({ state: "hold" })}>잠시 멈춤</button>}<button className="btn text red" onClick={() => del.current?.showModal()}>지우기</button></div>
      <dialog ref={del}><div className="g"><h2>이 주문을 지울까요?</h2><p>&lsquo;{o.title}&rsquo;의 내용이 모두 지워지고 되돌릴 수 없습니다. 마켓의 주문은 그대로 있습니다.</p><div className="acts"><button className="btn" onClick={() => del.current?.close()}>취소</button><button className="btn danger" disabled={busy} onClick={() => void remove()}>{busy ? "지우는 중" : "지우기"}</button></div></div></dialog>
      {msg && <Message market={MARKET[o.market]} text={msg} close={() => setMsg("")} />}
    </>
  );
}
/** 마켓 메시지에 붙여 넣을 문구. 자동으로 보내지 않는다. */
function Message({ market, text, close }: { market: string; text: string; close: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), box = useRef<HTMLTextAreaElement>(null), [body, setBody] = useState(text), [done, setDone] = useState("");
  useEffect(() => { const d = dlg.current; if (d && !d.open) d.showModal(); }, []);
  const copy = async () => { try { await navigator.clipboard.writeText(body); setDone("복사했어요. 마켓 메시지에 붙여 넣으세요."); } catch { box.current?.select(); setDone("선택해 두었어요. 길게 눌러 복사해 주세요."); } };
  return <dialog ref={dlg} onClose={close}><div className="g"><h2>{market} 메시지에 붙여 넣을 문구</h2><textarea ref={box} rows={10} aria-label="문구" value={body} onChange={(e) => { setBody(e.target.value); setDone(""); }} />{done && <p className="done" role="status">{done}</p>}<div className="acts"><button className="btn" onClick={() => dlg.current?.close()}>닫기</button><button className="btn p" onClick={() => void copy()}>복사</button></div></div></dialog>;
}
