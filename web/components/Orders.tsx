"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ask } from "./Ask";
import { SampleBox, SampleNote } from "./Sample";
import { FILTERS, MARKET, dueText, inFilter, money, search, status } from "@/lib/order";
import type { Order } from "@/lib/order";
import { loadOrders, setView, useOrders, useToday } from "@/lib/orders";
import { useAccount } from "@/lib/account";

const TONE: Record<string, string> = { "요구 확인": "amber", 테스트: "green", 완료: "green", 거절: "red", 보류: "plain" };
export const Status = ({ o }: { o: Order }) => <span className={`chip-s ${TONE[status(o)] ?? "violet"}`}>{status(o)}</span>;
export const Due = ({ o, today }: { o: Order; today: string }) => { const d = today ? dueText(o, today) : null; return d && <span className={`chip-s ${d.tone}`}>{d.text}</span>; };

export function OrderList() {
  const { list, load, q, filter } = useOrders(), a = useAccount(), today = useToday(), path = usePathname();
  const found = search(list, q, filter), shown = FILTERS.filter((f) => f === "전체" || list.some((o) => inFilter(o, f)) || f === filter);
  return (
    <div className="list g">
      <h1>주문</h1>
      <Ask /><SampleNote />
      {a.step === "in" && (load === "error" ? <section className="ask warn" role="status"><p><b>주문을 불러오지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={() => void loadOrders()}>다시 불러오기</button></section>
        : load === "load" ? <p className="empty" role="status">주문을 불러오고 있어요.</p>
        : !list.length ? <section className="card empty g"><p><b>아직 등록한 주문이 없어요.</b><br />마켓에서 받은 주문을 옮겨 적어 보세요.</p><Link className="btn p" href="/orders/new">첫 주문 등록</Link><SampleBox plain /></section>
        : <>
          <input type="search" aria-label="주문 찾기" placeholder="주문 이름, 마켓, 요청 내용" value={q} onChange={(e) => setView({ q: e.target.value })} />
          <div className="filters">{shown.map((f) => <button key={f} aria-pressed={f === filter} onClick={() => setView({ filter: f })}>{f} <span>{list.filter((o) => inFilter(o, f)).length}</span></button>)}</div>
          {found.length ? <ul className="cards">{found.map((o) => <li key={o.id}><Link className="ord" href={`/orders/${o.id}`} aria-current={path.startsWith(`/orders/${o.id}`) ? "page" : undefined}><span><b>{o.title}</b><Status o={o} /></span><span className="mut"><span>{o.sample && "예시 · "}{MARKET[o.market]} · {money(o)}</span><Due o={o} today={today} /></span></Link></li>)}</ul>
            : <div className="empty g"><p>맞는 주문이 없어요.</p><button className="btn" onClick={() => setView({ q: "", filter: "전체" })}>전체 보기</button></div>}
        </>)}
    </div>
  );
}
