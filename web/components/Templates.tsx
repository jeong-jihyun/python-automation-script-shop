"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAccount } from "@/lib/account";
import { KINDS, findScripts } from "@/lib/args";
import type { Script } from "@/lib/args";
import { SCRIPTS, scriptOf } from "@/lib/library";
import { useOrders } from "@/lib/orders";
import { addTemplate, dropTemplate, editTemplate, loadTemplates, setLib, useTemplates } from "@/lib/templates";
import type { Template } from "@/lib/templates";
import { Ask } from "./Ask";
import { Runner } from "./Runner";
import { Icon } from "./icons";

export const Kind = ({ s }: { s: Script }) => s.pc ? <span className="chip-s amber">PC 전용</span> : <span className="chip-s">{s.level}</span>;
const kept: Record<string, number> = {}; // 폰에서 목록으로 돌아오면 보던 자리를 다시 보여 준다
export function TemplateList() {
  const path = usePathname(), mine = path.startsWith("/templates/mine"), s = useTemplates(), a = useAccount(), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const y = kept[path]; if (y && matchMedia("(max-width:819px)").matches) scrollTo(0, y); delete kept[path]; }, [path]);
  const keep = () => { kept[mine ? "/templates/mine" : "/templates"] = scrollY; }, found = findScripts(SCRIPTS, s.q, s.kind);
  return (
    <div className="list g long" ref={box}>
      <h1>템플릿</h1>
      <div className="seg"><Link href="/templates" aria-current={mine ? undefined : "page"}>스크립트 {SCRIPTS.length}</Link><Link href="/templates/mine" aria-current={mine ? "page" : undefined}>내 템플릿{s.load === "ok" && ` ${s.list.length}`}</Link></div>
      {!mine ? <>
        <input type="search" aria-label="스크립트 찾기" placeholder="예: 엑셀, 정산, 파일 이름" value={s.q} onChange={(e) => setLib({ q: e.target.value, shown: 30 })} />
        <div className="filters">{KINDS.map((k) => <button key={k} aria-pressed={k === s.kind} onClick={() => setLib({ kind: k, shown: 30 })}>{k} <span>{findScripts(SCRIPTS, s.q, k).length}</span></button>)}</div>
        {found.length ? <ul className="cards">{found.slice(0, s.shown).map((x) => <li key={x.n}><Link className="ord" prefetch={false} href={`/templates/${x.n}`} onClick={keep} aria-current={path === `/templates/${x.n}` ? "page" : undefined}><span><b>{x.title}</b><Kind s={x} /></span><span className="mut">{x.n} · {x.desc}</span></Link></li>)}</ul>
          : <div className="empty g"><p>맞는 스크립트가 없어요.</p><button className="btn" onClick={() => setLib({ q: "", kind: "전체" })}>전체 보기</button></div>}
        {found.length > s.shown && <button className="btn" onClick={() => setLib({ shown: s.shown + 60 })}>{found.length - s.shown}개 더 보기</button>}
      </> : a.step !== "in" ? <Ask />
        : s.load === "error" ? <section className="ask warn" role="status"><p><b>내 템플릿을 불러오지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={() => void loadTemplates()}>다시 불러오기</button></section>
        : s.load === "load" ? <p className="empty" role="status">내 템플릿을 불러오고 있어요.</p>
        : !s.list.length ? <section className="card empty g"><p><b>아직 저장한 템플릿이 없어요.</b><br />스크립트에서 옵션을 정하고 &lsquo;내 템플릿으로 저장&rsquo;을 누르세요.</p><Link className="btn p" href="/templates">스크립트 보기</Link></section>
        : <ul className="cards">{s.list.map((t) => <li key={t.id}><Link className="ord" href={`/templates/mine/${t.id}`} onClick={keep} aria-current={path === `/templates/mine/${t.id}` ? "page" : undefined}><span><b>{t.name}</b><span className="chip-s violet">v{t.version}</span></span><span className="mut">{scriptOf(t.script)?.title ?? t.script}</span></Link></li>)}</ul>}
    </div>
  );
}
export function ScriptDetail({ n }: { n: string }) {
  const s = scriptOf(n), a = useAccount(), [save, setSave] = useState<string | null>(null);
  if (!s) return null;
  return (
    <>
      <Link className="btn text back" href="/templates" scroll={false}><Icon name="back" />스크립트 목록</Link>
      <div className="g tight"><div className="tags">{!s.pc && <span className="chip-s green">여기서 실행 가능</span>}<Kind s={s} /></div><h1>{s.title}</h1><p className="mut">{s.n} · {s.desc}</p></div>
      <Runner n={n} foot={(cmd) => a.step === "in" && <button className="btn" onClick={() => setSave(cmd)}>내 템플릿으로 저장</button>} />
      {a.step === "out" && <p className="mut">로그인하면 이 옵션을 내 템플릿으로 저장할 수 있어요. <Link className="inline" href="/login">로그인</Link></p>}
      {save !== null && <NameForm title="내 템플릿으로 저장" name={s.title} script={n} args={save} close={() => setSave(null)} />}
    </>
  );
}
export function TemplateDetail({ id }: { id: string }) {
  const { list, load } = useTemplates(), a = useAccount(), t = list.find((x) => x.id === id);
  if (t) return <Mine key={t.id} t={t} />;
  const back = <Link className="btn text back" href="/templates/mine" scroll={false}><Icon name="back" />내 템플릿</Link>;
  if (a.step === "out" || a.step === "offline") return <>{back}<div className="phone"><Ask /></div></>;
  return <>{back}<p className="empty" role="status">{load === "load" ? "템플릿을 불러오고 있어요." : load === "error" ? "템플릿을 불러오지 못했어요. 목록에서 다시 불러와 주세요." : "없는 템플릿이에요. 다른 기기에서 지웠을 수 있어요."}</p></>;
}
function Mine({ t }: { t: Template }) {
  const s = scriptOf(t.script), used = useOrders().list.filter((o) => o.template === t.id), router = useRouter(), del = useRef<HTMLDialogElement>(null), [form, setForm] = useState<"" | "edit" | "copy">(""), [err, setErr] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { document.title = `${t.name} | 자동손`; }, [t.name]);
  const save = async (args: string) => { setBusy(true); setMsg(""); const e = await editTemplate(t.id, { args, version: t.version + 1 }); setBusy(false); setErr(e); if (!e) setMsg(`v${t.version + 1}로 저장했어요. 이미 등록한 주문의 옵션은 그대로 둡니다.`); };
  const remove = async () => { setBusy(true); const e = await dropTemplate(t.id); setBusy(false); del.current?.close(); if (e) setErr(e); else router.replace("/templates/mine"); };
  return (
    <>
      <Link className="btn text back" href="/templates/mine" scroll={false}><Icon name="back" />내 템플릿</Link>
      <div className="g tight"><div className="tags"><span className="chip-s violet">v{t.version}</span>{s && <Kind s={s} />}<span className="chip-s">쓴 주문 {used.length}건</span></div><h1>{t.name}</h1><p className="mut">{s ? `${s.n} · ${s.title}` : t.script}</p>{t.note && <p className="pre">{t.note}</p>}</div>
      {err && <p className="error" role="alert">{err}</p>}{msg && <p className="done" role="status">{msg}</p>}
      <Runner n={t.script} args={t.args} foot={(cmd) => cmd !== t.args && <button className="btn" disabled={busy} onClick={() => void save(cmd)}>{busy ? "저장하는 중" : "바뀐 옵션 저장"}</button>} />
      <div className="acts end"><button className="btn" onClick={() => setForm("edit")}>이름과 메모 고치기</button><button className="btn" onClick={() => setForm("copy")}>복제</button><button className="btn text red" onClick={() => del.current?.showModal()}>지우기</button></div>
      <dialog ref={del}><div className="g"><h2>이 템플릿을 지울까요?</h2><p>&lsquo;{t.name}&rsquo; 템플릿을 지우면 되돌릴 수 없습니다.{used.length > 0 && ` 이 템플릿을 쓴 주문 ${used.length}건의 스크립트와 옵션은 그대로 남습니다.`}</p><div className="acts"><button className="btn" onClick={() => del.current?.close()}>취소</button><button className="btn danger" disabled={busy} onClick={() => void remove()}>{busy ? "지우는 중" : "지우기"}</button></div></div></dialog>
      {form === "edit" && <NameForm title="이름과 메모 고치기" id={t.id} name={t.name} note={t.note} script={t.script} args={t.args} close={() => setForm("")} />}
      {form === "copy" && <NameForm title="템플릿 복제" name={`${t.name.slice(0, 55)} 복사본`} note={t.note} script={t.script} args={t.args} close={() => setForm("")} />}
    </>
  );
}
/** id가 있으면 고치고, 없으면 새로 만들어 그 화면으로 간다 */
function NameForm({ title, id, name, note = "", script, args, close }: { title: string; id?: string; name: string; note?: string; script: string; args: string; close: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), made = useRef(""), router = useRouter(), [n, setN] = useState(name), [m, setM] = useState(note), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { const d = dlg.current; if (d && !d.open) d.showModal(); }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return; const x = { name: n.trim(), note: m.trim() }; if (!x.name) return setErr("이름을 적어 주세요");
    setBusy(true); setErr(""); const to = id ?? (made.current ||= crypto.randomUUID()), bad = id ? await editTemplate(id, x) : await addTemplate({ id: to, ...x, script, args });
    setBusy(false); if (bad) return setErr(bad); dlg.current?.close(); if (!id) router.push(`/templates/mine/${to}`);
  };
  return <dialog ref={dlg} onClose={close}><form className="g" noValidate onSubmit={(e) => void submit(e)}><h2>{title}</h2><label className="f">이름<input value={n} maxLength={60} aria-invalid={err && !n.trim() ? true : undefined} onChange={(e) => setN(e.target.value)} /></label><label className="f">메모 (선택)<textarea rows={3} maxLength={500} value={m} placeholder="예: 지점별 매출은 이 옵션으로" onChange={(e) => setM(e.target.value)} /></label>{!id && <p className="mut">실행 옵션 <code>{args || "(없음)"}</code></p>}{err && <p className="error" role="alert">{err}</p>}<div className="acts"><button type="button" className="btn" onClick={() => dlg.current?.close()}>취소</button><button className="btn p grow" disabled={busy}>{busy ? "저장하는 중" : "저장"}</button></div></form></dialog>;
}
