"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Ask } from "@/components/Ask";
import { useAccount } from "@/lib/account";

const DAY = "일월화수목금토";
export default function Home() {
  const a = useAccount(), [days, setDays] = useState<Date[]>([]);
  useEffect(() => { // 날짜는 보는 사람의 기기 기준. 자정을 넘기거나 다시 열면 새로 센다.
    const set = () => { const d = new Date(); setDays(Array.from({ length: 7 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + i))); };
    set(); addEventListener("focus", set); return () => removeEventListener("focus", set);
  }, []);
  const t = days[0];
  return (
    <>
      <div><p className="mut">{t ? `${t.getMonth() + 1}월 ${t.getDate()}일 ${DAY[t.getDay()]}요일` : "\u00a0"}</p><h1>{a.me ? `${a.me.name}님, 오늘 먼저 할 일` : "오늘 먼저 할 일"}</h1></div>
      <Ask />
      <div className="two">
        <div className="g">
          <section className="next"><h2>새 주문이 오면 여기에 모여요</h2><p>요구 확인, 작업, 테스트, 납품, 정산 순서로 다음 할 일을 하나씩 알려 드립니다.</p><Link className="btn" href="/orders">주문 화면 보기</Link></section>
          <div className="stats">{["진행 중", "샘플 기다림", "납품 준비"].map((x) => <div key={x}><b>0</b>{x}</div>)}</div>
        </div>
        <section className="card g"><h2>그다음 할 일</h2><p className="mut">남은 일이 없어요.</p></section>
      </div>
      <section className="week g"><h2>앞으로 7일 마감</h2><ol>{(days.length ? days : Array.from({ length: 7 }, () => null)).map((d, i) => <li key={i} className={i ? "" : "now"}><b>{d ? (i ? `${d.getDate()}일 ${DAY[d.getDay()]}` : "오늘") : "\u00a0"}</b></li>)}</ol></section>
    </>
  );
}
