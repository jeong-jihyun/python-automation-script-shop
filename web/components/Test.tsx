"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MINE, planTest, skipped, split, unique } from "@/lib/args";
import { baseFiles, getBody, scriptOf } from "@/lib/library";
import type { Body } from "@/lib/library";
import { testLine } from "@/lib/kit";
import type { Order } from "@/lib/order";
import { NET } from "@/lib/orders";
import { BIG, Broke, Stopped, picked, readFiles, runPython, stopPython, tooBig } from "@/lib/python";
import type { Result } from "@/lib/python";
import { recordRun } from "@/lib/runs";
import { saveFile, zip } from "@/lib/zip";
import { Shown, entries } from "./Runner";
import { Icon } from "./icons";

type Row = { name: string; cmd: string; state: "ok" | "check" | "error"; why: string; r?: Result };
const CHIP = { ok: ["green", "오류 없음"], check: ["amber", "확인 필요"], error: ["red", "오류"] } as const;
const ORDER = { error: 0, check: 1, ok: 2 };
const last = (s: string) => s.trim().split("\n").pop()?.trim().slice(0, 200) ?? "";
/** 주문의 '테스트' 단계: 고객 샘플 전부로 돌려 본다. 파일은 이 기기 안에서만 열린다. */
export function Test({ o, edit }: { o: Order; edit: (x: Partial<Order>) => Promise<boolean> }) {
  const s = scriptOf(o.script), now = o.step === 2 && o.state === "open";
  const [body, setBody] = useState<Body | "error" | null>(null), [files, setFiles] = useState<File[]>(() => picked.get(o.id) ?? []), [fix, setFix] = useState<Record<string, string>>({}), [rows, setRows] = useState<Row[] | null>(null), [going, setGoing] = useState<{ at: number; all: number; say: string } | null>(null), [ended, setEnded] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [seen, setSeen] = useState(false), up = useRef<HTMLInputElement>(null), on = useRef(true);
  const names = useMemo(() => unique(files.map((f) => f.name)), [files]), plan = planTest(o.args, names, fix);
  useEffect(() => { on.current = true; return () => { on.current = false; stopPython(); }; }, []);
  const bring = () => { setBody(null); getBody(o.script ?? "").then((b) => on.current && setBody(b), () => on.current && setBody("error")); };
  useEffect(bring, [o.script]);
  if (!s || !plan) return <section className="ask warn"><p><b>실행 옵션을 읽지 못했어요.</b> 작업 단계에서 따옴표를 확인해 주세요.</p>{now && <button className="btn" onClick={() => void edit({ step: 1 })}>작업으로 되돌리기</button>}</section>;
  const save = async (x: Partial<Order>) => { setBusy(true); await edit(x); if (on.current) setBusy(false); };
  const record = (failed: number, runs: number, how: "app" | "pc" = "app") => ({ at: new Date().toISOString(), how, total: how === "app" && plan.need ? files.length : 0, runs, failed, kept: how === "app" ? plan.kept : [] });
  const pick = (l: FileList | null) => { const f = [...(l ?? [])]; if (!f.length) return; if (tooBig(f)) { setErr(BIG); return; } setErr(""); setRows(null); setEnded(false); setFix({}); setFiles(f); picked.set(o.id, f); };
  // 예시 주문: 고객 파일이 없어도 눌러 볼 수 있게 스크립트의 샘플을 고객 파일처럼 넣는다
  const fake = () => { if (!body || body === "error") return; const w = split(o.args) ?? [], l = body.files.filter(([k]) => w.some((x) => k === x || k.startsWith(`${x}/`))).map(([k, v]) => new File([Uint8Array.from(atob(v), (c) => c.charCodeAt(0))], k.split("/").pop()!)); const d = new DataTransfer(); l.forEach((f) => d.items.add(f)); pick(d.files); };
  const back = now && <button className="btn" disabled={busy || !!going} onClick={() => void save({ step: 1 })}>작업으로 되돌리기</button>;
  const old = o.test && !rows && <p className={o.test.failed ? "error" : "done"}>{new Date(o.test.at).getMonth() + 1}월 {new Date(o.test.at).getDate()}일 테스트: {testLine(o.test)}</p>;
  if (s.pc) return <>{old}<section className="card g"><h2>내 PC에서 확인하는 스크립트예요</h2><p>{s.pc}. 브라우저에서는 시험할 수 없으니 내 PC에서 고객 샘플로 실행해 주세요.</p>{now && <label className="ck"><input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} /><span>고객 샘플로 실행했고 결과가 맞아요</span></label>}</section>{now && <button className="btn p" disabled={!seen || busy} onClick={() => void save({ test: record(0, 1, "pc"), step: 3 })}>납품 준비로</button>}{back}</>;
  if (!body) return <p className="empty" role="status">스크립트를 불러오고 있어요.</p>;
  if (body === "error") return <section className="ask warn" role="status"><p><b>스크립트를 불러오지 못했어요.</b> {NET.split(". ")[1]}</p><button className="btn" onClick={bring}>다시 불러오기</button></section>;

  const go = async (runs: { cmd: string; names: string[]; label: string }[]) => {
    const out: Row[] = [], base = baseFiles(body); let room = 200e6; setErr(""); setRows([]); setEnded(false); setGoing({ at: 0, all: runs.length, say: "준비하고 있어요" });
    for (const [i, x] of runs.entries()) {
      try {
        const use = files.map((f, k) => [f, names[k]] as const).filter(([, n]) => x.names.includes(n));
        const r = await runPython({ tools: body.tools, cmd: x.cmd, files: [...base, ...await readFiles(use.map((u) => u[0]), use.map((u) => u[1]), MINE)] }, (say) => on.current && setGoing({ at: i, all: runs.length, say }));
        for (const f of r.files) if (f.bytes) { if (f.bytes.length <= room) room -= f.bytes.length; else delete f.bytes; }
        const bad = r.crash || r.code === 2, skip = skipped(r.out); out.push({ name: x.label, cmd: x.cmd, state: bad ? "error" : r.code || skip ? "check" : "ok", why: bad ? last(r.out) : skip || (r.code ? last(r.out) : ""), r });
      } catch (e) {
        if (!on.current) return;
        if (e instanceof Broke) out.push({ name: x.label, cmd: x.cmd, state: "error", why: `실행하다가 멈췄어요. ${e.message}` });
        else { setGoing(null); setRows(out.length ? [...out] : null); setErr(e instanceof Stopped ? "테스트를 멈췄어요. 끝까지 돌려야 납품할 수 있어요." : e instanceof DOMException ? "고른 파일을 읽지 못했어요. 파일을 다시 골라 주세요." : `실행 도구를 준비하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (${e instanceof Error ? e.message : ""})`); return; }
      }
      if (!on.current) return; setRows([...out]);
    }
    setGoing(null); return out;
  };
  const test = async () => {
    const out = await go(plan.runs.map((x) => ({ ...x, label: plan.each ? x.names[0] : files.length > 1 ? `파일 ${files.length}개 한 번에` : names[0] ?? "실행" }))); if (!out) return;
    const failed = out.filter((r) => r.state === "error").length; setEnded(true);
    void recordRun(s.n, failed ? "error" : out.some((r) => r.state === "check") ? "check" : "ok");
    if (failed || o.test) await edit({ test: failed ? record(failed, out.length) : null }); // 통과는 결과를 눈으로 보고 넘길 때 기록한다
  };
  // 폴더째 처리하다 멈추면 한 개씩 돌려 어느 파일 때문인지 찾는다
  const find = async () => { const out = await go(names.flatMap((n) => planTest(o.args, [n])?.runs.map((x) => ({ ...x, label: n })) ?? [])); if (!out) return; const bad = out.filter((r) => r.state === "error"); setRows(bad.length ? bad : out); setErr(bad.length ? `${names.length}개 중 ${bad.length}개에서 오류가 났어요.` : "한 개씩은 모두 됩니다. 파일을 함께 넣었을 때만 나는 오류예요."); };
  const failed = rows?.filter((r) => r.state === "error").length ?? 0, check = rows?.filter((r) => r.state === "check").length ?? 0, passed = ended && !failed && !going, whole = !plan.each && files.length > 1 && rows?.length === 1 && failed === 1;
  return (
    <>
      {old}
      <section className="card g"><div className="row"><h2>{plan.need ? `고객 샘플 ${files.length}개` : "넣을 파일이 없는 작업이에요"}</h2><span className="mut">{s.title}</span></div>
        <p className="mut"><code>{o.args || "(옵션 없음)"}</code></p>
        {now && <>{plan.need && <><button className="btn" disabled={!!going} onClick={() => up.current?.click()}>{files.length ? "샘플 다시 고르기" : "고객 샘플 고르기"}</button>{o.sample && !files.length && <button className="btn" onClick={fake}>예시 파일 넣기</button>}<input ref={up} type="file" multiple hidden aria-label="고객 샘플" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} /></>}
          <p className="mut">파일은 이 기기 안에서만 열립니다. 하나라도 오류가 나면 납품으로 넘어갈 수 없어요.</p>
          {files.length > 0 && plan.pairs.length > 0 && <div className="g tight"><h3>어느 파일을 어디에 쓸까요</h3>{plan.pairs.map(([w, n]) => <label key={w} className="f">{w.replace(/^sample\w*\//, "")} 자리<select value={n} disabled={!!going} onChange={(e) => { setFix({ ...fix, [w]: e.target.value }); setRows(null); setEnded(false); }}>{!n && <option value="">자동손 샘플 사용</option>}{names.map((x) => <option key={x}>{x}</option>)}</select></label>)}</div>}
          {files.length > 0 && !plan.runs.length && <p className="alert">이 스크립트에 맞는 종류의 파일이 없어요. {plan.kept.length > 0 && `필요한 종류: ${[...new Set(plan.kept.map((k) => `.${k.split(".").pop()}`))].join(", ")}`}</p>}
          {plan.runs.length > 0 && plan.kept.length > 0 && files.length > 0 && <p className="alert">{plan.kept.map((k) => k.split("/").pop()).join(", ")}은 고객 파일이 없어 자동손 샘플을 씁니다. 납품 묶음에도 함께 들어가니 내용이 맞는지 확인해 주세요.</p>}
          {plan.runs.length > 0 && plan.unused.length > 0 && <p className="mut">옵션에 바로 쓰이지 않는 파일 {plan.unused.length}개: {plan.unused.slice(0, 5).join(", ")}</p>}
          {going ? <><div className="bar"><i style={{ width: `${Math.max(4, (going.at / going.all) * 100)}%` }} /></div><div className="run" role="status"><span>{going.all > 1 ? `${going.at} / ${going.all}개 확인 중` : going.say}{going.all > 1 && going.at === 0 && <span className="mut"> {going.say}</span>}</span><button className="btn" onClick={stopPython}>멈추기</button></div></>
            : <button className={passed ? "btn" : "btn p"} disabled={!plan.runs.length || (plan.need && !files.length)} onClick={() => void test()}><Icon name="play" />{rows ? "다시 테스트" : plan.need ? files.length ? `샘플 ${files.length}개 모두 테스트` : "샘플을 고르면 테스트할 수 있어요" : "실행해서 테스트"}</button>}</>}
        {err && <p className="error" role="alert">{err}</p>}</section>
      {rows && rows.length > 0 && <section className="card g"><div className="row"><h2>{[failed > 0 && `오류 ${failed}개`, check > 0 && `확인 필요 ${check}개`, rows.length > failed + check && `오류 없음 ${rows.length - failed - check}개`].filter(Boolean).join(", ")}</h2>{rows.some((r) => r.r && entries(r.r).length) && !going && <button className="btn" onClick={() => saveFile("테스트 결과 파일.zip", zip(rows.flatMap((r) => r.r ? entries(r.r).map(([n, b]) => [rows.length > 1 ? `${r.name}/${n}` : n, b] as [string, Uint8Array<ArrayBuffer>]) : [])))}>결과 모두 받기</button>}</div>
        <div>{[...rows].sort((a, b) => ORDER[a.state] - ORDER[b.state]).map((r) => <Line key={r.name} r={r} open={rows.length === 1} />)}</div>
        {whole && !going && <button className="btn" onClick={() => void find()}>어느 파일 때문인지 찾기</button>}</section>}
      {now && passed && <><p className="done">{check ? `오류는 없지만 확인할 내용이 ${check}개 있어요. 건너뛴 파일이나 줄이 없는지 결과를 열어 보고 넘어가 주세요.` : "오류 없이 끝났어요. 오류가 없어도 내용이 틀릴 수 있으니 결과 파일을 열어 확인해 주세요."}</p><button className="btn p" disabled={busy} onClick={() => void save({ test: record(0, rows?.length ?? 1), step: 3 })}>결과가 맞아요, 납품 준비로</button></>}
      {now && !rows && o.test && !o.test.failed && <button className="btn p" disabled={busy} onClick={() => void save({ step: 3 })}>통과한 기록으로 납품 준비로</button>}
      {back}
    </>
  );
}
function Line({ r, open }: { r: Row; open: boolean }) {
  const [on, setOn] = useState(open);
  return <details className="res" open={on} onToggle={(e) => setOn(e.currentTarget.open)}><summary><span className={`chip-s ${CHIP[r.state][0]}`}>{CHIP[r.state][1]}</span><b>{r.name}</b>{r.why && <span className="mut why">{r.why}</span>}</summary>{on && (r.r ? <Shown cmd={r.cmd} r={r.r} /> : <p className="mut">{r.why}</p>)}</details>;
}
