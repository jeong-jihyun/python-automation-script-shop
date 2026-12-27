"use client";
import Link from "next/link";
import { Ask } from "@/components/Ask";
import { Due } from "@/components/Orders";
import { SampleNote } from "@/components/Sample";
import { Icon } from "@/components/icons";
import type { IconName } from "@/components/icons";
import { useAccount } from "@/lib/account";
import { MARKET, active, addDays, byDue, daysLeft, nextAction } from "@/lib/order";
import { useSells } from "@/lib/sells";
import type { Filter } from "@/lib/order";
import { loadOrders, setView, useOrders, useToday } from "@/lib/orders";

const DAY = "일월화수목금토", ICON: IconName[] = ["ask", "code", "play", "box", "revenue"];
const at = (s: string) => new Date(`${s}T12:00:00`);
export default function Home() {
  const a = useAccount(), { list, load } = useOrders(), asks = useSells().asks.filter((q) => q.state === "new").length, today = useToday(), t = today ? at(today) : null;
  const todo = list.filter(active).sort(byDue), first = todo[0], rest = todo.slice(1), wait = a.step === "wait" || (a.step === "in" && load === "load");
  const soon = a.settings.due_alert && today ? todo.filter((o) => o.step < 4 && daysLeft(o.due, today) <= 2).length : 0;
  const stats: [string, number, Filter][] = [["진행 중", todo.length, "전체"], ["샘플 기다림", todo.filter((o) => !o.checks.includes("smp")).length, "요구 확인"], ["납품 준비", todo.filter((o) => o.step === 3).length, "납품"]];
  return (
    <>
      <div><p className="mut">{t ? `${t.getMonth() + 1}월 ${t.getDate()}일 ${DAY[t.getDay()]}요일` : "\u00a0"}</p><h1>{a.me ? `${a.me.name}님, 오늘 먼저 할 일` : "오늘 먼저 할 일"}</h1></div>
      <Ask /><SampleNote />
      {a.step === "in" && load === "error" && <section className="ask warn" role="status"><p><b>주문을 불러오지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={() => void loadOrders()}>다시 불러오기</button></section>}
      {soon > 0 && <p className="alert">48시간 안에 마감하거나 이미 지난 주문이 <b>{soon}건</b> 있어요.</p>}
      {asks > 0 && <Link className="todo" href="/sell/asks"><span className="ic"><Icon name="ask" /></span><span><b>답장할 문의 {asks}건</b><small>견적을 만들어 답하기</small></span></Link>}
      <div className="two">
        <div className="g">
          {first ? <section className="next"><div className="row"><Due o={first} today={today} /><span>{MARKET[first.market]}</span></div><div><h2>{first.title}</h2><p>{nextAction(first)}</p></div><Link className="btn" href={`/orders/${first.id}`}>이어서 하기</Link></section>
            : <section className="next"><h2>{wait ? "주문을 불러오고 있어요" : "새 주문이 오면 여기에 모여요"}</h2><p>요구 확인, 작업, 테스트, 납품, 정산 순서로 다음 할 일을 하나씩 알려 드립니다.</p>{!wait && <Link className="btn" href={a.step === "in" ? "/orders/new" : "/login"}>{a.step === "in" ? "새 주문 등록" : "로그인하고 시작"}</Link>}</section>}
          <div className="stats">{stats.map(([name, n, f]) => <Link key={name} href="/orders" onClick={() => setView({ q: "", filter: n ? f : "전체" })}><b>{n}</b>{name}</Link>)}</div>
        </div>
        <section className="g"><h2>그다음 할 일</h2>{rest.length ? <ul className="cards">{rest.slice(0, 5).map((o) => <li key={o.id}><Link className="todo" href={`/orders/${o.id}`}><span className="ic"><Icon name={ICON[o.step]} /></span><span><b>{nextAction(o)}</b><small>{o.title}</small></span><Due o={o} today={today} /></Link></li>)}</ul> : <p className="mut">남은 일이 없어요.</p>}{rest.length > 5 && <Link className="inline" href="/orders" onClick={() => setView({ q: "", filter: "전체" })}>{rest.length - 5}건 더 보기</Link>}</section>
      </div>
      <section className="week g"><h2>앞으로 7일 마감</h2><ol>{Array.from({ length: 7 }, (_, i) => { const d = today && addDays(today, i), x = d ? at(d) : null; return <li key={i} className={i ? "" : "now"}><b>{x ? (i ? `${x.getDate()}일 ${DAY[x.getDay()]}` : "오늘") : "\u00a0"}</b>{todo.filter((o) => o.step < 4 && o.due === d).map((o) => <Link key={o.id} href={`/orders/${o.id}`}>{o.title}</Link>)}</li>; })}</ol></section>
    </>
  );
}
