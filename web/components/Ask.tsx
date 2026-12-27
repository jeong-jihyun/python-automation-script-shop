"use client";
import Link from "next/link";
import { load, useAccount } from "@/lib/account";

/** 로그인 전이거나 연결이 끊겼을 때만 보이는 안내 */
export function Ask() {
  const a = useAccount();
  if (a.step === "out") return <section className="ask"><p><b>로그인하면 폰과 PC에서 같은 내용을 봅니다.</b></p><Link className="btn" href="/login">로그인</Link></section>;
  if (a.step === "offline") return <section className="ask warn" role="status"><p><b>서버와 연결하지 못했어요.</b> 인터넷 연결을 확인해 주세요.</p><button className="btn" onClick={() => void load()}>다시 연결</button></section>;
  return null;
}
