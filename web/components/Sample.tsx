"use client";
import { useState } from "react";
import { useAccount } from "@/lib/account";
import { dropSample, putSample, useOrders, useToday } from "@/lib/orders";
import { loadSells } from "@/lib/sells";
import { loadTemplates } from "@/lib/templates";

function useSample() {
  const a = useAccount(), { list, load } = useOrders(), today = useToday(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const run = async (f: () => Promise<string>) => { setBusy(true); setErr(""); setErr(await f()); await Promise.all([loadTemplates(a.me?.id), loadSells(a.me?.id)]); setBusy(false); };
  return { ready: a.step === "in" && load === "ok" && !!today, count: list.filter((o) => o.sample).length, busy, err, put: () => void run(() => putSample(today, a.settings.usd_rate)), drop: () => void run(dropSample) };
}
/** 예시가 섞여 있는 동안 홈, 주문, 수익 위에 보인다. 실제 수익과 헷갈리지 않게 한다. */
export function SampleNote() {
  const s = useSample(); if (!s.ready || !s.count) return null;
  return <section className="ask warn"><p><b>예시 주문 {s.count}건이 들어 있어요.</b> 금액과 건수에 함께 계산됩니다.{s.err && <span className="err"> {s.err}</span>}</p><button className="btn" disabled={s.busy} onClick={s.drop}>{s.busy ? "지우는 중" : "예시 지우기"}</button></section>;
}
/** 넣기와 지우기. 마이와 빈 주문 목록에서 쓴다. */
export function SampleBox({ plain }: { plain?: boolean }) {
  const s = useSample(); if (!s.ready) return null;
  const btn = s.count ? <button className="btn" disabled={s.busy} onClick={s.drop}>{s.busy ? "지우는 중" : `예시 주문 ${s.count}건 지우기`}</button> : <button className="btn" disabled={s.busy} onClick={s.put}>{s.busy ? "넣는 중" : "예시 데이터 넣기"}</button>;
  if (plain) return <>{btn}{s.err && <p className="error" role="alert">{s.err}</p>}</>;
  return <section className="card g"><h2>예시 데이터</h2><p>상품, 문의, 단계별 주문, 템플릿을 넣어 눌러 볼 수 있어요. 지울 때는 예시만 지우고 내가 등록한 것은 그대로 둡니다.</p>{btn}{s.err && <p className="error" role="alert">{s.err}</p>}</section>;
}
