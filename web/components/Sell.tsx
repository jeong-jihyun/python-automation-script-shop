"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAccount } from "@/lib/account";
import { scriptOf } from "@/lib/library";
import { MARKET } from "@/lib/order";
import type { Market } from "@/lib/order";
import { useOrders, useToday } from "@/lib/orders";
import { ASK_STATE, PACKS, fromPack, price, quoteText, readProduct, readQuote, sortAsks, startProduct, startQuote } from "@/lib/sell";
import type { AskState, Inquiry, PackForm, Product, ProductForm, QuoteForm } from "@/lib/sell";
import { accept, addRow, dropRow, editRow, loadSells, useSells } from "@/lib/sells";
import { Ask } from "./Ask";
import { Message } from "./Message";
import { SampleNote } from "./Sample";
import { Picker } from "./Work";
import { Icon } from "./icons";

const TONE: Record<AskState, string> = { new: "amber", quoted: "violet", won: "green", lost: "plain" };
const State = ({ q }: { q: Inquiry }) => <span className={`chip-s ${TONE[q.state]}`}>{ASK_STATE[q.state]}</span>;
const Back = ({ asks }: { asks?: boolean }) => <Link className="btn text back" href={asks ? "/sell/asks" : "/sell"}><Icon name="back" />{asks ? "문의 목록" : "상품 목록"}</Link>;
const range = (p: Product) => { const l = p.packs.map((x) => x.price), a = Math.min(...l), b = Math.max(...l); return a === b ? price(p.market, a) : `${price(p.market, a)} ~ ${price(p.market, b)}`; };
const Times = ({ value, set, label = "수정 횟수" }: { value: string; set: (v: string) => void; label?: string }) => <label className="f">{label}<select value={value} onChange={(e) => set(e.target.value)}>{[...new Set([0, 1, 2, 3, 5, 10, Number(value)])].sort((x, y) => x - y).map((n) => <option key={n} value={n}>{n ? `${n}회` : "없음"}</option>)}</select></label>;
const Markets = ({ value, set }: { value: Market; set: (m: Market) => void }) => <fieldset><legend>마켓</legend><div className="seg">{(Object.keys(MARKET) as Market[]).map((m) => <label key={m}><input type="radio" name="market" checked={value === m} onChange={() => set(m)} /><span>{MARKET[m]}</span></label>)}</div></fieldset>;

export function SellList() {
  const path = usePathname(), asks = path.startsWith("/sell/asks"), a = useAccount(), s = useSells(), [f, setF] = useState<AskState | "">(""), wait = s.asks.filter((q) => q.state === "new").length;
  const shown = sortAsks(s.asks).filter((q) => !f || q.state === f);
  return (
    <div className="list g">
      <h1>판매</h1>
      <Ask /><SampleNote />
      <div className="seg"><Link href="/sell" aria-current={asks ? undefined : "page"}>내 상품{s.load === "ok" && ` ${s.products.length}`}</Link><Link href="/sell/asks" aria-current={asks ? "page" : undefined}>문의·견적{wait > 0 && ` ${wait}`}</Link></div>
      {a.step === "in" && (s.load === "error" ? <section className="ask warn" role="status"><p><b>판매 내용을 불러오지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={() => void loadSells()}>다시 불러오기</button></section>
        : s.load === "load" ? <p className="empty" role="status">판매 내용을 불러오고 있어요.</p>
        : !asks ? <>
          <Link className="btn p" href="/sell/new"><Icon name="plus" />상품 만들기</Link>
          {s.products.length ? <ul className="cards">{s.products.map((p) => <li key={p.id}><Link className="ord" href={`/sell/${p.id}`} aria-current={path.startsWith(`/sell/${p.id}`) ? "page" : undefined}><span><b>{p.name}</b><span className="chip-s">{MARKET[p.market]}</span></span><span className="mut">{p.sample && "예시 · "}{range(p)}</span></Link></li>)}</ul>
            : <p className="empty"><b>아직 만든 상품이 없어요.</b><br />팔 스크립트와 패키지 가격을 정해 두면 견적을 바로 낼 수 있어요.</p>}
        </> : <>
          <Link className="btn p" href="/sell/asks/new"><Icon name="plus" />문의 적기</Link>
          {s.asks.length ? <>
            <div className="filters">{(["", "new", "quoted", "won", "lost"] as const).map((k) => <button key={k} aria-pressed={k === f} onClick={() => setF(k)}>{k ? ASK_STATE[k] : "전체"} <span>{s.asks.filter((q) => !k || q.state === k).length}</span></button>)}</div>
            {shown.length ? <ul className="cards">{shown.map((q) => <li key={q.id}><Link className="ord" href={`/sell/asks/${q.id}`} aria-current={path.startsWith(`/sell/asks/${q.id}`) ? "page" : undefined}><span><b>{q.title}</b><State q={q} /></span><span className="mut">{q.sample && "예시 · "}{MARKET[q.market]} · {q.amount === null ? "견적 전" : price(q.market, q.amount)}</span></Link></li>)}</ul> : <p className="empty">이 상태의 문의가 없어요.</p>}
          </> : <p className="empty"><b>아직 적은 문의가 없어요.</b><br />마켓에서 받은 문의를 옮겨 적으면 견적 문구를 만들어 드려요.</p>}
        </>)}
    </div>
  );
}

const Missing = ({ asks }: { asks?: boolean }) => { const s = useSells(), a = useAccount(); return <><Back asks={asks} />{a.step === "in" && <p className="empty" role="status">{s.load === "load" ? "불러오고 있어요." : s.load === "error" ? "불러오지 못했어요. 목록에서 다시 불러와 주세요." : "없는 내용이에요. 다른 기기에서 지웠을 수 있어요."}</p>}</>; };
function Remove({ title, text, run, to }: { title: string; text: string; run: () => Promise<string>; to: string }) {
  const dlg = useRef<HTMLDialogElement>(null), router = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const go = async () => { setBusy(true); setErr(""); const e = await run(); setBusy(false); if (e) return setErr(e); dlg.current?.close(); router.replace(to); };
  return <><button className="btn text red" onClick={() => { setErr(""); dlg.current?.showModal(); }}>지우기</button><dialog ref={dlg}><div className="g"><h2>{title}</h2><p>{text}</p>{err && <p className="error" role="alert">{err}</p>}<div className="acts"><button className="btn" onClick={() => dlg.current?.close()}>취소</button><button className="btn danger" disabled={busy} onClick={() => void go()}>{busy ? "지우는 중" : "지우기"}</button></div></div></dialog></>;
}

export function ProductDetail({ id }: { id: string }) {
  const p = useSells().products.find((x) => x.id === id), s = scriptOf(p?.script ?? null);
  useEffect(() => { document.title = `${p?.name ?? "내 상품"} | 자동손`; }, [p?.name]);
  if (!p) return <Missing />;
  return <>
    <Back />
    <div className="g tight"><div className="tags"><span className="chip-s violet">{MARKET[p.market]}</span>{p.sample && <span className="chip-s">예시</span>}</div><h1>{p.name}</h1><p className="mut">{s ? <>쓰는 스크립트 · {s.n} {s.title}</> : "스크립트를 정하지 않았어요"}</p></div>
    {p.packs.map((x) => <section className="card g tight" key={x.name}><div className="row"><h2>{x.name}</h2><b>{price(p.market, x.price)}</b></div><p className="mut">작업 {x.days}일 · 수정 {x.revisions ? `${x.revisions}회` : "없음"}</p>{x.items && <p className="pre">{x.items}</p>}</section>)}
    <Link className="btn p" href={`/sell/asks/new?product=${p.id}`}>이 상품으로 문의 적기</Link>
    <div className="acts end"><Link className="btn" href={`/sell/${p.id}/edit`}>고치기</Link><Remove title="이 상품을 지울까요?" text={`'${p.name}'의 가격과 내용이 지워지고 되돌릴 수 없습니다. 이미 적은 문의와 주문은 그대로 남습니다.`} run={() => dropRow("products", p.id)} to="/sell" /></div>
  </>;
}

const bad = (errs: Record<string, string | undefined>, k: string) => ({ "aria-invalid": errs[k] ? true : undefined, "aria-describedby": errs[k] ? `e-${k}` : undefined });
const Note = ({ errs, k }: { errs: Record<string, string | undefined>; k: string }) => errs[k] ? <span className="err" id={`e-${k}`}>{errs[k]}</span> : null;
const focusBad = (box: HTMLElement | null) => setTimeout(() => box?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());

export function ProductEdit({ id }: { id: string }) { const p = useSells().products.find((x) => x.id === id); return p ? <ProductFormView key={p.id} p={p} /> : <Missing />; }
export function ProductFormView({ p }: { p?: Product }) {
  const a = useAccount(), router = useRouter(), made = useRef(""), box = useRef<HTMLFormElement>(null), touched = useRef(false);
  const [f, setF] = useState<ProductForm>(() => startProduct(p, a.settings.market)), [use, setUse] = useState({ script: p?.script ?? null, args: p?.args ?? "" }), [choose, setChoose] = useState(false), [errs, setErrs] = useState<Record<string, string>>({}), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { document.title = `${p ? "상품 고치기" : "상품 만들기"} | 자동손`; }, [p]);
  useEffect(() => { if (!p && !touched.current) setF((x) => ({ ...x, market: a.settings.market })); }, [p, a.settings.market]);
  const clear = (k: string) => setErrs((e) => Object.fromEntries(Object.entries(e).filter(([x]) => x !== k)));
  const pack = (i: number, x: Partial<PackForm>) => { setF((v) => ({ ...v, packs: v.packs.map((y, j) => (j === i ? { ...y, ...x } : y)) })); Object.keys(x).forEach((k) => clear(`${k}${i}`)); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return; const { errors, value } = readProduct(f); setErrs(errors); setErr("");
    if (Object.keys(errors).length) return void focusBad(box.current);
    setBusy(true); const to = p?.id ?? (made.current ||= crypto.randomUUID()), no = p ? await editRow("products", p.id, { ...value, ...use }) : await addRow("products", { id: to, ...value, ...use });
    setBusy(false); if (no) return setErr(no); router.replace(`/sell/${to}`);
  };
  if (a.step !== "in") return <div className="g phone"><h1>상품 만들기</h1><Ask /></div>;
  const s = scriptOf(use.script), unit = f.market === "fiverr" ? "달러" : "원";
  return (
    <form className="g form" ref={box} noValidate onSubmit={(e) => void submit(e)}>
      <h1>{p ? "상품 고치기" : "상품 만들기"}</h1>
      <label className="f">상품 이름<input value={f.name} maxLength={60} placeholder="예: 여러 엑셀 한 파일로 합치기" {...bad(errs, "name")} onChange={(e) => { setF({ ...f, name: e.target.value }); clear("name"); }} /><Note errs={errs} k="name" /></label>
      <Markets value={f.market} set={(market) => { touched.current = true; setF({ ...f, market }); }} />
      {choose || !s ? <Picker title="팔 스크립트 (나중에 정해도 돼요)" pick={async (x) => { setUse({ script: x.script, args: x.args }); setChoose(false); return true; }} close={s ? () => setChoose(false) : undefined} />
        : <section className="card g tight"><h2>팔 스크립트</h2><p>{s.n} · {s.title}</p><button type="button" className="btn" onClick={() => setChoose(true)}>다른 스크립트로 바꾸기</button></section>}
      {f.packs.map((x, i) => <section className="card g" key={PACKS[i]}><h2>{PACKS[i]} 패키지{i > 0 && <span className="mut"> (선택)</span>}</h2>
        <div className="pair"><label className="f">가격 ({unit})<input inputMode="decimal" value={x.price} {...bad(errs, `price${i}`)} onChange={(e) => pack(i, { price: e.target.value })} /><Note errs={errs} k={`price${i}`} /></label>
          <label className="f">작업 기간 (일)<input inputMode="numeric" value={x.days} {...bad(errs, `days${i}`)} onChange={(e) => pack(i, { days: e.target.value })} /><Note errs={errs} k={`days${i}`} /></label></div>
        <Times value={x.revisions} set={(revisions) => pack(i, { revisions })} />
        <label className="f">포함되는 것 (한 줄에 하나씩)<textarea rows={3} maxLength={1000} value={x.items} placeholder={i ? "" : "예: 파일 합치기 1종\n윈도우 실행 파일과 사용법"} onChange={(e) => pack(i, { items: e.target.value })} /></label></section>)}
      {err && <p className="error" role="alert">{err}</p>}
      <div className="acts"><button type="button" className="btn" onClick={() => router.push(p ? `/sell/${p.id}` : "/sell")}>취소</button><button className="btn p grow" disabled={busy}>{busy ? "저장하는 중" : p ? "저장" : "상품 저장"}</button></div>
    </form>
  );
}

const KEEP = "jadongson.ask"; // 마켓 앱을 오가며 적다 만 문의. 이 탭에서만 남고 저장하면 지운다.
type AskForm = { title: string; product: string; market: Market; request: string };
export function AskEdit({ id }: { id: string }) { const q = useSells().asks.find((x) => x.id === id); return q ? <AskFormView key={q.id} q={q} /> : <Missing asks />; }
export function AskFormView({ q }: { q?: Inquiry }) {
  const a = useAccount(), { products, load } = useSells(), router = useRouter(), made = useRef(""), box = useRef<HTMLFormElement>(null), ready = useRef(!!q);
  const [f, setF] = useState<AskForm>(() => q ? { title: q.title, product: q.product ?? "", market: q.market, request: q.request } : { title: "", product: "", market: "kmong", request: "" }), [errs, setErrs] = useState<Record<string, string>>({}), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { document.title = `${q ? "문의 고치기" : "문의 적기"} | 자동손`; }, [q]);
  useEffect(() => { // 새 문의: 적다 만 것을 잇고, 상품 화면에서 왔으면 그 상품을 고른다
    if (ready.current || load !== "ok") return; ready.current = true; let old: Partial<AskForm> = {};
    try { old = JSON.parse(sessionStorage.getItem(KEEP) ?? "{}"); } catch { /* 저장이 막힌 브라우저 */ }
    const want = new URLSearchParams(location.search).get("product") ?? old.product, p = products.find((x) => x.id === want);
    setF((x) => ({ ...x, market: a.settings.market, ...old, product: p?.id ?? "", ...(p ? { market: p.market } : {}) }));
  }, [load, products, a.settings.market]);
  const set = (x: Partial<AskForm>) => { const next = { ...f, ...x }; setF(next); setErrs({}); if (!q) try { sessionStorage.setItem(KEEP, JSON.stringify(next)); } catch { /* 저장이 막힌 브라우저 */ } };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (busy) return; const title = f.title.trim(); setErr("");
    if (!title) { setErrs({ title: "무엇을 원하는지 한 줄로 적어 주세요" }); return void focusBad(box.current); }
    const row = { title, request: f.request.trim(), market: f.market, product: f.product || null };
    // 상품이나 마켓이 바뀌면 앞의 견적은 맞지 않으므로 비운다
    const fresh = q && (q.product !== row.product || q.market !== row.market) ? { pack: "", amount: null, days: null, state: "new" as const } : {};
    setBusy(true); const to = q?.id ?? (made.current ||= crypto.randomUUID()), no = q ? await editRow("asks", q.id, { ...row, ...fresh }) : await addRow("asks", { id: to, ...row });
    setBusy(false); if (no) return setErr(no); if (!q) try { sessionStorage.removeItem(KEEP); } catch { /* 저장이 막힌 브라우저 */ }
    router.replace(`/sell/asks/${to}`);
  };
  if (a.step !== "in") return <div className="g phone"><h1>문의 적기</h1><Ask /></div>;
  return (
    <form className="g form" ref={box} noValidate onSubmit={(e) => void submit(e)}>
      <h1>{q ? "문의 고치기" : "문의 적기"}</h1>
      <label className="f">무엇을 원하나요<input value={f.title} maxLength={80} placeholder="예: 매장 12곳 매출 합치기" {...bad(errs, "title")} onChange={(e) => set({ title: e.target.value })} /><Note errs={errs} k="title" /></label>
      <label className="f">어떤 상품에 온 문의인가요<select value={f.product} onChange={(e) => { const p = products.find((x) => x.id === e.target.value); set({ product: e.target.value, ...(p ? { market: p.market } : {}) }); }}><option value="">상품 없이 직접 견적</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {!f.product && <Markets value={f.market} set={(market) => set({ market })} />}
      <label className="f">고객 문의<textarea rows={6} maxLength={4000} value={f.request} placeholder="마켓 메시지 내용을 붙여 넣으세요. 연락처 같은 개인정보는 빼 주세요." onChange={(e) => set({ request: e.target.value })} /></label>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="acts"><button type="button" className="btn" onClick={() => router.push(q ? `/sell/asks/${q.id}` : "/sell/asks")}>취소</button><button className="btn p grow" disabled={busy}>{busy ? "저장하는 중" : q ? "저장" : "저장하고 견적 만들기"}</button></div>
    </form>
  );
}

export function AskDetail({ id }: { id: string }) { const q = useSells().asks.find((x) => x.id === id); return q ? <Quote key={q.id} q={q} /> : <Missing asks />; }
function Quote({ q }: { q: Inquiry }) {
  const p = useSells().products.find((x) => x.id === q.product), orders = useOrders(), today = useToday(), router = useRouter(), box = useRef<HTMLElement>(null);
  const [f, setF] = useState<QuoteForm>(() => startQuote(q)), [errs, setErrs] = useState<Partial<Record<"amount" | "days", string>>>({}), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { document.title = `${q.title} | 자동손`; }, [q.title]);
  const made = orders.list.some((o) => o.id === q.id), gone = q.state === "won" && orders.load === "ok" && !made, open = q.state === "new" || q.state === "quoted" || gone;
  const set = (x: Partial<QuoteForm>) => { setF({ ...f, ...x }); setErrs({}); };
  const run = async (job: () => Promise<string>) => { setBusy(true); setErr(""); const e = await job(); setBusy(false); setErr(e); return !e; };
  const check = () => { const { errors, value } = readQuote(f, q.market); setErrs(errors); if (!Object.keys(errors).length) return value; focusBad(box.current); return null; };
  const write = async () => { const v = check(); if (v && await run(() => editRow("asks", q.id, v))) setMsg(quoteText(q, v, p)); };
  const sent = async () => { const v = check(); if (v) await run(() => editRow("asks", q.id, { ...v, state: "quoted" })); };
  const won = async () => { const v = check(); if (v && today && await run(() => accept(q, v, today))) router.push(`/orders/${q.id}`); };
  return <>
    <Back asks />
    <div className="g tight"><div className="tags"><State q={q} />{q.sample && <span className="chip-s">예시</span>}</div><h1>{q.title}</h1><p className="mut">{MARKET[q.market]} · {p ? p.name : "상품 없이 직접 견적"}</p></div>
    {err && <p className="error" role="alert">{err}</p>}
    <section className="card g tight"><h2>고객 문의</h2><p className="pre">{q.request || <span className="mut">적어 둔 내용이 없어요.</span>}</p></section>
    {q.state === "won" && made && <><p className="done">{q.amount !== null && price(q.market, q.amount)}에 주문으로 등록했어요.</p><Link className="btn p" href={`/orders/${q.id}`}>주문 보기</Link></>}
    {gone && <p className="alert">이 문의로 만든 주문이 지워졌어요. 다시 진행하려면 주문으로 등록하세요.</p>}
    {q.state === "lost" && <section className="ask"><p><b>진행하지 않은 문의예요.</b></p><button className="btn" disabled={busy} onClick={() => void run(() => editRow("asks", q.id, { state: "new" }))}>다시 견적 내기</button></section>}
    {open && <>
      <section className="card g" ref={box}><h2>견적</h2>
        {p && <div className="g tight" role="group" aria-label="패키지">{p.packs.map((x) => <button key={x.name} className={`ord${f.pack === x.name ? " sel" : ""}`} aria-pressed={f.pack === x.name} onClick={() => set(fromPack(x))}><span><b>{x.name}</b><b>{price(p.market, x.price)}</b></span><span className="mut">작업 {x.days}일 · 수정 {x.revisions ? `${x.revisions}회` : "없음"}</span></button>)}</div>}
        <div className="pair"><label className="f">금액 ({q.market === "fiverr" ? "달러" : "원"})<input inputMode="decimal" value={f.amount} {...bad(errs, "amount")} onChange={(e) => set({ amount: e.target.value })} /><Note errs={errs} k="amount" /></label>
          <label className="f">작업 기간 (일)<input inputMode="numeric" value={f.days} {...bad(errs, "days")} onChange={(e) => set({ days: e.target.value })} /><Note errs={errs} k="days" /></label></div>
        <Times value={f.revisions} set={(revisions) => set({ revisions })} />
        <button className={q.state === "new" ? "btn p" : "btn"} disabled={busy} onClick={() => void write()}><Icon name="copy" />견적 문구 만들기</button></section>
      {q.state === "new" && <button className="btn" disabled={busy} onClick={() => void sent()}>견적을 보냈어요</button>}
      <button className={q.state === "new" ? "btn" : "btn p"} disabled={busy} onClick={() => void won()}>고객이 수락했어요 (주문으로 등록)</button>
      {!gone && <button className="btn text" disabled={busy} onClick={() => void run(() => editRow("asks", q.id, { state: "lost" }))}>진행하지 않기로 했어요</button>}
    </>}
    <div className="acts end">{q.state !== "won" && <Link className="btn" href={`/sell/asks/${q.id}/edit`}>고치기</Link>}<Remove title="이 문의를 지울까요?" text={`'${q.title}' 문의와 견적이 지워지고 되돌릴 수 없습니다.${made ? " 이 문의로 만든 주문은 그대로 남습니다." : ""}`} run={() => dropRow("asks", q.id)} to="/sell/asks" /></div>
    {msg && <Message market={MARKET[q.market]} text={msg} close={() => setMsg("")} />}
  </>;
}
