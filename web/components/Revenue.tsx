"use client";
import { useState } from "react";
import Link from "next/link";
import { useAccount } from "@/lib/account";
import { scriptOf } from "@/lib/library";
import { MARKET, money } from "@/lib/order";
import type { Market, Order } from "@/lib/order";
import { loadOrders, setView, useOrders, useToday } from "@/lib/orders";
import { PERIODS, byWork, inPeriod, inWon, months, perHour, timeText, total, won } from "@/lib/revenue";
import type { Period } from "@/lib/revenue";
import { useTemplates } from "@/lib/templates";
import { Ask } from "./Ask";
import { SampleNote } from "./Sample";

export function Revenue() {
  const a = useAccount(), { list, load } = useOrders(), tpl = useTemplates().list, today = useToday(), [p, setP] = useState<Period>("이번 달"), [all, setAll] = useState(false);
  if (a.step !== "in") return <Ask />;
  if (load === "error") return <section className="ask warn" role="status"><p><b>주문을 불러오지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={() => void loadOrders()}>다시 불러오기</button></section>;
  if (load === "load" || !today) return <p className="empty" role="status">수익을 계산하고 있어요.</p>;
  const l = list.filter((o) => inPeriod(o, p, today)).sort((x, y) => (y.settled_on ?? "").localeCompare(x.settled_on ?? "")), t = total(l), wait = list.filter((o) => o.state === "open" && o.step === 4), any = list.some((o) => o.state === "done");
  const name = (o: Order) => tpl.find((x) => x.id === o.template)?.name ?? scriptOf(o.script)?.title ?? "기타", work = byWork(l, name), top = work[0]?.hour || 1, m = months(list, today), high = Math.max(1, ...m.map((x) => x.net)), usd = l.some((o) => o.currency === "USD");
  return (
    <>
      <SampleNote />
      {wait.length > 0 && <section className="ask"><p><b>정산을 적지 않은 주문이 {wait.length}건 있어요.</b> 적어야 수익에 들어갑니다.</p><Link className="btn" href={wait.length === 1 ? `/orders/${wait[0].id}` : "/orders"} onClick={() => setView({ q: "", filter: wait.length === 1 ? "전체" : "정산" })}>정산 적기</Link></section>}
      <div className="filters">{PERIODS.map((x) => <button key={x} aria-pressed={x === p} onClick={() => { setP(x); setAll(false); }}>{x}</button>)}</div>
      {!l.length ? <section className="card empty g"><p><b>{p === "전체" || !any ? "아직 정산한 주문이 없어요." : `${p}에 정산한 주문이 없어요.`}</b><br />주문의 마지막 단계에서 수수료와 작업 시간을 적으면 여기에 모입니다.</p></section> : <div className="two">
        <section className="card"><h2>예상 정산액</h2><p className="big">{won(t.net)}</p>
          <ul className="kit"><li><span>끝난 주문 {t.count}건</span><b>{won(t.gross)}</b></li><li><span>마켓 수수료</span><b>-{won(t.fee)}</b></li>{t.refund > 0 && <li><span>환불</span><b>-{won(t.refund)}</b></li>}{t.cost > 0 && <li><span>환전·지급 비용</span><b>-{won(t.cost)}</b></li>}<li><span>작업 시간</span><b>{timeText(t.minutes)}</b></li><li><span>시간당</span><b>{won(perHour(t))}</b></li></ul>
          <p className="mut">직접 적은 금액으로 계산하며 세금은 빼지 않았습니다.{usd && " 달러는 주문마다 적어 둔 환율로 바꿨습니다."}</p></section>
        <section className="card g"><div><h2>어떤 작업이 시간 대비 좋은가</h2><p className="mut">시간당 예상 정산액</p></div><ul className="bars">{work.slice(0, 8).map((x) => <li key={x.name}><div className="row"><span>{x.name}</span><b>{won(x.hour)}</b></div><div className="bar" aria-hidden="true"><i style={{ width: `${(x.hour / top) * 100}%` }} /></div><span className="mut">{x.count}건 · {timeText(x.minutes)}</span></li>)}</ul></section></div>}
      {any && <div className="two">
        <section className="card g"><h2>최근 6개월</h2><ul className="bars">{m.map((x) => <li key={x.month}><div className="row"><span>{Number(x.month.slice(5))}월{x.month.endsWith("-01") && ` (${x.month.slice(0, 4)})`}</span><b>{won(x.net)}</b></div><div className="bar" aria-hidden="true"><i style={{ width: `${(x.net / high) * 100}%` }} /></div></li>)}</ul></section>
        {l.length > 0 && <section className="card g"><h2>{p === "전체" ? "정산한 주문" : `${p} 정산한 주문`}</h2>{(["kmong", "fiverr"] as Market[]).every((k) => l.some((o) => o.market === k)) && <p className="mut">{(["kmong", "fiverr"] as Market[]).map((k) => `${MARKET[k]} ${won(total(l.filter((o) => o.market === k)).net)}`).join(" · ")}</p>}
          <ul className="kit">{l.slice(0, all ? undefined : 6).map((o) => <li key={o.id}><Link className="done-order" href={`/orders/${o.id}`}><span><b>{o.title}</b><span className="mut">{MARKET[o.market]} · {money(o)} · {Number(o.settled_on!.slice(5, 7))}월 {Number(o.settled_on!.slice(8))}일</span></span><b>{won(inWon(o).net)}</b></Link></li>)}</ul>{l.length > 6 && !all && <button className="btn" onClick={() => setAll(true)}>{l.length - 6}건 더 보기</button>}</section>}</div>}
    </>
  );
}
