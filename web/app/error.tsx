"use client";
import Link from "next/link";
/** 화면을 그리다 멈췄을 때. 저장한 내용은 서버에 있으므로 다시 열면 된다. */
export default function Broken({ reset }: { reset: () => void }) { return <section className="card soon" role="alert"><h2>화면을 여는 중에 문제가 생겼어요</h2><p>저장한 내용은 그대로 있습니다. 다시 열어 보세요.</p><div className="acts"><button className="btn p" onClick={reset}>다시 열기</button><Link className="btn" href="/">홈으로</Link></div></section>; }
