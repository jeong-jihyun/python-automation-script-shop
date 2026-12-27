"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Ask } from "@/components/Ask";
import { ExportBox } from "@/components/Export";
import { SampleBox } from "@/components/Sample";
import { eraseMine, saveSettings, signOut, useAccount } from "@/lib/account";
import type { Settings } from "@/lib/account";
import type { Market } from "@/lib/order";
import { clearOrders } from "@/lib/orders";
import { clearRuns } from "@/lib/runs";
import { clearSells } from "@/lib/sells";
import { clearTemplates } from "@/lib/templates";

export default function MePage() {
  const a = useAccount(), s = a.settings, ok = a.step === "in";
  const [rate, setRate] = useState(String(s.usd_rate)), [note, setNote] = useState<{ bad: boolean; text: string } | null>(null), dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { document.title = "마이 | 자동손"; }, []);
  useEffect(() => setRate(String(s.usd_rate)), [s.usd_rate]);
  useEffect(() => { if (!note || note.bad) return; const t = setTimeout(() => setNote(null), 2500); return () => clearTimeout(t); }, [note]);
  const save = async (x: Partial<Settings>) => setNote(await saveSettings(x) ? { bad: false, text: "저장했어요" } : { bad: true, text: "저장하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요." });
  const saveRate = () => {
    const n = Number(rate.replace(/,/g, "")); if (n === s.usd_rate) return setRate(String(n));
    if (!(n >= 1 && n <= 10000)) return setNote({ bad: true, text: "환율은 1부터 10,000 사이로 적어 주세요." });
    void save({ usd_rate: Math.round(n * 100) / 100 });
  };
  const erase = async () => { dlg.current?.close(); const ok = await eraseMine(); if (ok) { clearOrders(); clearSells(); clearTemplates(); clearRuns(); } setNote(ok ? { bad: false, text: "저장한 내용을 지웠어요" } : { bad: true, text: "지우지 못했어요. 잠시 뒤 다시 해 주세요." }); };
  return (
    <>
      <h1>마이</h1>
      <Ask />
      {note && <p className={note.bad ? "error" : "done"} role="status">{note.text}</p>}
      <div className="two">
        <div className="g">{a.me && <section className="card g"><h2>계정</h2><div><b>{a.me.name}</b><p className="mut">{[a.me.email, a.me.via && `${a.me.via}로 로그인`].filter(Boolean).join(" · ")}</p></div>
          <div className="acts"><button className="btn" onClick={() => void signOut()}>로그아웃</button><button className="btn text" onClick={() => dlg.current?.showModal()}>저장한 내용 지우기</button></div></section>}
        <section className="card g"><h2>고객 파일</h2><p>샘플 파일은 이 기기 안에서만 열고 서버로 보내지 않습니다.</p><Link className="inline" href="/privacy">저장하는 정보 보기</Link></section></div>
        <div className="g"><section className="card g"><h2>기본값</h2>{!ok && <p className="mut">로그인하면 바꿀 수 있어요.</p>}
          <label className="f">새 주문의 마켓<select value={s.market} disabled={!ok} onChange={(e) => void save({ market: e.target.value as Market })}><option value="kmong">크몽</option><option value="fiverr">Fiverr</option></select></label>
          <form onSubmit={(e) => { e.preventDefault(); saveRate(); }}><label className="f">1달러를 몇 원으로 볼까요<input id="rate" inputMode="decimal" enterKeyHint="done" value={rate} disabled={!ok} onChange={(e) => setRate(e.target.value)} onBlur={saveRate} /></label></form>
          <label className="ck"><input type="checkbox" checked={s.due_alert} disabled={!ok} onChange={(e) => void save({ due_alert: e.target.checked })} /><span>마감 48시간 전에 홈에 표시</span></label></section><ExportBox /><SampleBox /></div>
      </div>
      <dialog ref={dlg}><div className="g"><h2>저장한 내용을 지울까요?</h2><p>자동손에 저장한 상품, 문의, 주문, 내 템플릿, 실행 기록, 기본값이 모두 지워지고 되돌릴 수 없습니다. 로그인 계정은 그대로 남습니다.</p><div className="acts"><button className="btn" onClick={() => dlg.current?.close()}>취소</button><button className="btn danger" onClick={() => void erase()}>지우기</button></div></div></dialog>
    </>
  );
}
