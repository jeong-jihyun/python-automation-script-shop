"use client";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Provider } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ask } from "@/components/Ask";
import { Icon } from "@/components/icons";
import { sb, startAccount, useAccount } from "@/lib/account";

const WAIT = 60;
const SOCIAL: [string, string, string][] = [["kakao", "kakao", "카카오로 로그인"], ["custom:naver", "naver", "네이버로 로그인"], ["google", "google", "Google로 로그인"]];

export default function Login() {
  const a = useAccount(), router = useRouter();
  const [email, setEmail] = useState(""), [sent, setSent] = useState(""), [code, setCode] = useState(""), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [left, setLeft] = useState(0);
  useEffect(() => {
    document.title = "로그인 | 자동손";
    const why = new URLSearchParams(location.search).get("error") ?? new URLSearchParams(location.hash.slice(1)).get("error"); // 취소하거나 실패하면 주소에 까닭이 붙어 돌아온다
    void startAccount(true);
    if (why) { setErr(why === "access_denied" ? "로그인을 취소했어요. 다시 하려면 아래에서 골라 주세요." : "로그인을 마치지 못했어요. 다시 하거나 다른 방법을 골라 주세요."); history.replaceState(null, "", "/login"); }
    const back = (e: PageTransitionEvent) => { if (e.persisted) setBusy(""); };
    addEventListener("pageshow", back); return () => removeEventListener("pageshow", back);
  }, []);
  useEffect(() => { if (a.step === "in") router.replace("/"); }, [a.step, router]);
  useEffect(() => { if (left <= 0) return; const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); }, [left]);

  const social = async (provider: string) => {
    setBusy(provider); setErr("");
    try { const { error } = await (await sb()).auth.signInWithOAuth({ provider: provider as Provider, options: { redirectTo: `${location.origin}/login` } }); if (error) throw error; }
    catch { setBusy(""); setErr("로그인 화면을 열지 못했어요. 다시 눌러 주세요."); }
  };
  const send = async (to: string) => {
    setBusy("mail"); setErr("");
    try {
      const { error } = await (await sb()).auth.signInWithOtp({ email: to, options: { shouldCreateUser: true } });
      if (error) setErr(error.status === 429 ? "메일을 너무 자주 보냈어요. 잠시 뒤 다시 눌러 주세요." : error.code === "email_address_invalid" || error.code === "validation_failed" ? "이메일 주소를 확인해 주세요." : "메일을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.");
      else { setSent(to); setCode(""); setLeft(WAIT); }
    } catch { setErr("인터넷 연결을 확인해 주세요."); }
    setBusy("");
  };
  const verify = async (token: string) => {
    setBusy("code"); setErr("");
    try {
      const { error } = await (await sb()).auth.verifyOtp({ email: sent, token, type: "email" });
      if (error) setErr(error.status === 429 ? "너무 여러 번 시도했어요. 잠시 뒤 다시 해 주세요." : !error.status ? "인터넷 연결을 확인해 주세요." : "번호가 맞지 않거나 시간이 지났어요. 가장 최근 메일의 번호인지 확인해 주세요.");
    } catch { setErr("인터넷 연결을 확인해 주세요."); }
    setBusy("");
  };
  const submit = (e: FormEvent) => { e.preventDefault(); if (busy) return; if (sent) { if (code.length === 6) void verify(code); } else void send(email.trim()); };
  return (
    <div className="login g">
      <span className="mark"><Icon name="hand" /></span>
      <div><h1>주문부터 납품까지<br />빠뜨리지 않게</h1><p className="mut">폰과 PC에서 같은 주문을 이어서 봅니다.</p></div>
      {err && <p className="error" role="alert">{err}</p>}
      {a.step === "offline" && <Ask />}
      {a.me ? <p className="card" role="status">{a.me.name}님, 들어가는 중이에요.</p> : <section className="card g">
        {!sent && <>{SOCIAL.map(([id, cls, name]) => <button key={id} className={`btn ${cls}`} disabled={!!busy} onClick={() => void social(id)}>{busy === id ? "여는 중" : name}</button>)}<p className="or">또는</p></>}
        <form className="g" onSubmit={submit}>
          {!sent ? <><label className="f">이메일로 로그인<input type="email" required autoComplete="email" inputMode="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></label><button className="btn p" disabled={!!busy || !email.trim()}>{busy === "mail" ? "보내는 중" : "인증번호 받기"}</button></>
            : <><p><b>{sent}</b>로 6자리 번호를 보냈어요. 안 보이면 스팸함도 확인해 주세요.</p>
              <label className="f">인증번호<input autoFocus autoComplete="one-time-code" inputMode="numeric" maxLength={6} value={code} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6 && !busy) void verify(v); }} /></label>
              <button className="btn p" disabled={!!busy || code.length < 6}>{busy === "code" ? "확인 중" : "로그인"}</button>
              <div className="acts"><button type="button" className="btn text" onClick={() => { setSent(""); setErr(""); }}>이메일 바꾸기</button><button type="button" className="btn text" disabled={left > 0 || !!busy} onClick={() => void send(sent)}>{left > 0 ? `${left}초 뒤 다시 보내기` : "번호 다시 보내기"}</button></div></>}
        </form>
      </section>}
      <p className="mut"><Link className="inline" href="/privacy">저장하는 정보 보기</Link></p>
    </div>
  );
}
