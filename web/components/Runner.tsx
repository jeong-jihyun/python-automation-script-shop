"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { MINE, size, split, unique, withMine } from "@/lib/args";
import { baseFiles, getBody, scriptOf } from "@/lib/library";
import type { Body } from "@/lib/library";
import { BIG, Broke, Stopped, picked, readFiles, runPython, stopPython, tooBig } from "@/lib/python";
import type { Made, Result } from "@/lib/python";
import { recordRun } from "@/lib/runs";
import { saveFile, zip } from "@/lib/zip";
import type { Entry } from "@/lib/zip";
import { Icon } from "./icons";

/** 스크립트 하나를 샘플이나 내 파일로 돌려 본다. args는 저장된 옵션(없으면 첫 예시), foot은 옵션을 쓰는 버튼들. keep은 고른 파일을 기억할 주문 번호. */
export function Runner({ n, args, foot, keep }: { n: string; args?: string; keep?: string; foot?: (cmd: string) => ReactNode }) {
  const s = scriptOf(n), [body, setBody] = useState<Body | "error" | null>(null), [typed, setTyped] = useState<string | null>(null), [mine, setMine] = useState<File[]>(() => picked.get(keep ?? "") ?? []), [busy, setBusy] = useState(""), [sec, setSec] = useState(0), [err, setErr] = useState(""), [res, setRes] = useState<{ cmd: string; r: Result } | null>(null), [copied, setCopied] = useState(""), up = useRef<HTMLInputElement>(null), top = useRef<HTMLElement>(null);
  const bring = () => { setBody(null); getBody(n).then(setBody, () => setBody("error")); };
  useEffect(() => { let on = true; getBody(n).then((b) => on && setBody(b), () => on && setBody("error")); return () => { on = false; stopPython(); }; }, [n]);
  useEffect(() => { if (!busy) return; const t0 = Date.now(), t = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 500); return () => { clearInterval(t); setSec(0); }; }, [!busy]);
  const names = useMemo(() => unique(mine.map((f) => f.name)), [mine]);
  if (!s) return <p className="empty">없는 스크립트예요.</p>;
  if (!body) return <p className="empty" role="status">스크립트를 불러오고 있어요.</p>;
  if (body === "error") return <section className="ask warn" role="status"><p><b>스크립트를 불러오지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={bring}>다시 불러오기</button></section>;
  const cmd = typed ?? args ?? body.examples[0] ?? "", real = withMine(cmd, names), kinds = [...new Set(real.kept.map((k) => k.split(".").pop()))];
  const pick = (l: FileList | null) => { const f = [...(l ?? [])]; if (!f.length) return; if (tooBig(f)) { setErr(BIG); return; } setErr(""); setRes(null); setMine(f); if (keep) picked.set(keep, f); };
  const run = async () => {
    if (split(cmd) === null) { setErr("따옴표가 닫히지 않았어요. 실행 옵션을 확인해 주세요."); return; }
    setErr(""); setRes(null); setBusy("준비하고 있어요");
    try {
      const r = await runPython({ tools: body.tools, cmd: real.cmd, files: [...baseFiles(body), ...await readFiles(mine, names, MINE)] }, setBusy);
      void recordRun(n, r.crash || r.code === 2 ? "error" : r.code ? "check" : "ok");
      setRes({ cmd: real.cmd, r }); setTimeout(() => top.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    } catch (e) {
      if (e instanceof Stopped) setErr("실행을 멈췄어요."); else if (e instanceof DOMException) setErr("고른 파일을 읽지 못했어요. 파일을 다시 골라 주세요.");
      else if (e instanceof Broke) { void recordRun(n, "error"); setErr(`실행하다가 멈췄어요. 파일이 너무 크면 나누어 넣어 주세요. (${e.message})`); }
      else setErr(`실행 도구를 준비하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (${e instanceof Error ? e.message : ""})`);
    }
    setBusy("");
  };
  const copy = async () => { try { await navigator.clipboard.writeText(body.src); setCopied("복사했어요"); } catch { setCopied("복사하지 못했어요. 코드를 길게 눌러 복사해 주세요."); } };
  return (
    <>
      {s.pc && <p className="alert">{s.pc}. 브라우저는 이 일을 할 수 없어 내 PC에서 실행해야 합니다.</p>}
      <section className="card g">
        {body.examples.length > 1 && <label className="f">실행 예시<select value={body.examples.includes(cmd) ? cmd : ""} disabled={!!busy} onChange={(e) => { setTyped(e.target.value); setRes(null); }}>{!body.examples.includes(cmd) && <option value="" disabled>직접 적은 옵션</option>}{body.examples.map((x) => <option key={x} value={x}>{x || "(옵션 없음)"}</option>)}</select></label>}
        <label className="f">실행 옵션<textarea className="code" rows={2} value={cmd} maxLength={1000} disabled={!!busy} autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => setTyped(e.target.value.replace(/\n/g, " "))} /></label>
        {body.options.length > 0 && <details><summary>옵션 설명 {body.options.length}개</summary><dl className="opts">{body.options.map(([k, h, must]) => <div key={k}><dt>{k}{must && <span className="chip-s violet">꼭 필요</span>}</dt><dd>{h || "설명이 없어요"}</dd></div>)}</dl></details>}
        {!s.pc && <>
          <div className="g tight"><button className="btn" disabled={!!busy} onClick={() => up.current?.click()}>내 파일로 해 보기</button><input ref={up} type="file" multiple hidden aria-label="내 파일" onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
            {mine.length ? <><p className="mut">고른 파일 {mine.length}개: {names.slice(0, 5).join(", ")}{names.length > 5 && ` 외 ${names.length - 5}개`}</p>{real.cmd !== cmd && <p className="mut">실행할 때 <code>{real.cmd}</code> 로 바뀝니다.</p>}{kinds.length > 0 && <p className="alert">{kinds.map((k) => `.${k}`).join(", ")} 파일이 없어서 그 자리는 샘플로 실행합니다.</p>}<button className="btn text" disabled={!!busy} onClick={() => { setMine([]); setRes(null); if (keep) picked.delete(keep); }}>샘플로 되돌리기</button></>
              : <p className="mut">{body.files.length ? `고르지 않으면 샘플 ${body.files.length}개로 실행합니다. ` : ""}파일은 이 기기 밖으로 나가지 않습니다.</p>}</div>
          {busy ? <div className="run" role="status"><span>{busy} <span className="mut">{sec}초</span></span><button className="btn" onClick={stopPython}>멈추기</button></div> : <button className="btn p" onClick={() => void run()}><Icon name="play" />실행</button>}</>}
        {err && <p className="error" role="alert">{err}</p>}
        {foot?.(cmd)}
      </section>
      {res && <section ref={top}><Shown {...res} /></section>}
      <details className="card"><summary>코드 보기</summary><div className="acts"><button className="btn" onClick={() => void copy()}><Icon name="copy" />코드 복사</button>{copied && <span className="mut" role="status">{copied}</span>}</div><pre className="codebox" tabIndex={0}>{body.src}</pre></details>
    </>
  );
}
const entry = (f: Made): Entry[] => (f.bytes ? [[f.name, f.bytes]] : []);
export const entries = (r: Result) => r.files.flatMap(entry);
export function Shown({ cmd, r }: { cmd: string; r: Result }) {
  const bad = r.crash || r.code === 2, head = r.crash ? "오류로 멈췄어요" : r.code === 2 ? "실행 옵션을 확인해 주세요" : r.code ? "끝났어요, 확인할 것이 있어요" : "끝났어요";
  return <div className="g"><section className="card g"><div className="row" role="status"><h2>{head}</h2><span className={`chip-s ${bad ? "red" : r.code ? "amber" : "green"}`}>{r.sec < 0.1 ? "0.1초 안" : `${r.sec.toFixed(1)}초`}</span></div><p className="mut"><code>python main.py {cmd}</code></p><pre className="codebox" tabIndex={0}>{r.out || "(화면에 나온 글이 없어요)"}</pre>{r.cut && <p className="mut">글이 길어 앞부분만 보여 줍니다.</p>}</section>
    {r.files.length > 0 && <section className="card g"><div className="row"><h2>만들어진 파일 {r.files.length + r.more}개</h2>{r.files.length > 1 && <button className="btn" onClick={() => saveFile("결과.zip", zip(entries(r)))}>모두 받기</button>}</div>{entries(r).length < r.files.length + r.more && <p className="alert">결과가 너무 커서 {r.files.length + r.more - entries(r).length}개는 받을 수 없어요.</p>}{r.files.slice(0, 50).map((f) => <File1 key={f.name} f={f} />)}{r.files.length > 50 && <p className="mut">앞의 50개만 보여 줍니다. 모두 받기에는 {entries(r).length}개가 들어 있어요.</p>}</section>}</div>;
}
function File1({ f }: { f: Made }) {
  const [src, setSrc] = useState("");
  useEffect(() => { if (!f.bytes || !f.image) return; const u = URL.createObjectURL(new Blob([f.bytes], { type: `image/${f.image}` })); setSrc(u); return () => URL.revokeObjectURL(u); }, [f]);
  return <div className="g tight"><div className="row"><span><b>{f.name}</b> <span className="mut">{size(f.size)}</span></span>{f.bytes && <button className="btn" aria-label={`${f.name} 받기`} onClick={() => f.bytes && saveFile(f.name.split("/").pop()!, new Blob([f.bytes]))}>받기</button>}</div>
    {src ? <img className="shot" src={src} alt={f.name} /> : f.rows?.length ? <div className="tb" tabIndex={0}><table><tbody>{f.rows.map((w, i) => <tr key={i}>{w.map((c, j) => i ? <td key={j}>{c}</td> : <th key={j}>{c}</th>)}</tr>)}</tbody></table></div> : f.text ? <pre className="codebox" tabIndex={0}>{f.text}</pre> : <p className="mut">미리 보기가 없는 종류예요.</p>}</div>;
}
