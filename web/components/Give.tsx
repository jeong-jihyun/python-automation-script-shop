"use client";
import { useState } from "react";
import { makeKit, testLine } from "@/lib/kit";
import { getBody } from "@/lib/library";
import { MARKET, giveText } from "@/lib/order";
import type { Order } from "@/lib/order";
import { NET } from "@/lib/orders";
import { fileName, saveFile, zip } from "@/lib/zip";
import { Message } from "./Message";
import { Icon } from "./icons";

const ITEMS = [["실행.bat", "두 번 눌러 실행 (윈도우)"], ["사용법.txt", "설치와 실행 순서"], ["테스트 결과.txt", "샘플로 확인한 기록"], ["넣을파일 폴더", "처리할 파일을 넣는 곳"], ["main.py, run.py", "스크립트와 실행을 돕는 파일"], ["실행파일 만들기.bat", "파이썬 없는 PC용 run.exe 만들기"]];
/** 주문의 '납품' 단계: 고객에게 줄 묶음과 안내 문구. 마켓에는 직접 올린다. */
export function Give({ o, edit }: { o: Order; edit: (x: Partial<Order>) => Promise<boolean> }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [got, setGot] = useState(false), [msg, setMsg] = useState(false), open = o.state === "open", now = open && o.step === 3;
  if (!o.test) return null;
  const t = o.test, name = `${fileName(o.title)}.zip`;
  const save = async (x: Partial<Order>) => { setBusy(true); await edit(x); setBusy(false); };
  const make = async () => {
    setBusy(true); setErr("");
    try { const [b, r] = await Promise.all([getBody(o.script ?? ""), fetch("/kit/run.py")]); if (!r.ok) throw new Error(); saveFile(name, zip(makeKit({ ...o, test: t }, b, await r.text()))); setGot(true); } catch { setErr(NET.replace("저장하지", "묶음을 만들지")); }
    setBusy(false);
  };
  return (
    <>
      <p className="done">{testLine(t)}</p>
      <section className="card g"><h2>고객에게 줄 묶음</h2><ul className="kit">{ITEMS.map(([a, b]) => <li key={a}><b>{a}</b><span className="mut">{b}</span></li>)}</ul>
        <p className="mut">고객의 샘플 파일은 넣지 않습니다. 원본을 건드리지 않고 결과를 따로 만드는 묶음이에요.</p>
        <button className={now && !got ? "btn p" : "btn"} disabled={busy} onClick={() => void make()}><Icon name="box" />{got ? "묶음 다시 받기" : "묶음 받기 (zip)"}</button>
        {got && <p className="mut" role="status">{name}을 받았어요. 풀어서 한 번 실행해 본 뒤 올려 주세요.</p>}{err && <p className="error" role="alert">{err}</p>}</section>
      <p className="alert">파이썬이 없는 고객에게는 내 윈도우 PC에서 &lsquo;실행파일 만들기.bat&rsquo;을 눌러 만든 run.exe를 함께 주세요. 브라우저에서는 .exe를 만들 수 없습니다.</p>
      <button className="btn" onClick={() => setMsg(true)}><Icon name="copy" />납품 안내 문구</button>
      {now && <button className={got ? "btn p" : "btn"} disabled={busy} onClick={() => void save({ step: 4, delivered_at: new Date().toISOString() })}>마켓에 올렸어요</button>}
      {open && <section className="card g"><div className="row"><span>남은 수정 횟수</span><b>{o.revisions}회</b></div>{o.revisions ? <button className="btn" disabled={busy} onClick={() => void save({ step: 1, revisions: o.revisions - 1, test: null, delivered_at: null })}>수정 요청 받음 (작업으로)</button> : <p className="mut">약속한 수정을 모두 했어요. 더 해 주기로 했다면 아래 &lsquo;고치기&rsquo;에서 횟수를 늘려 주세요.</p>}</section>}
      {now && <button className="btn text" disabled={busy} onClick={() => void save({ step: 2 })}>테스트로 되돌리기</button>}
      {msg && <Message market={MARKET[o.market]} text={giveText(o)} close={() => setMsg(false)} />}
    </>
  );
}
