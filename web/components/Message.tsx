"use client";
import { useEffect, useRef, useState } from "react";
/** 마켓 메시지에 붙여 넣을 문구. 자동으로 보내지 않는다. */
export function Message({ market, text, close }: { market: string; text: string; close: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), box = useRef<HTMLTextAreaElement>(null), [body, setBody] = useState(text), [done, setDone] = useState("");
  useEffect(() => { const d = dlg.current; if (d && !d.open) d.showModal(); }, []);
  const copy = async () => { try { await navigator.clipboard.writeText(body); setDone("복사했어요. 마켓 메시지에 붙여 넣으세요."); } catch { box.current?.select(); setDone("선택해 두었어요. 길게 눌러 복사해 주세요."); } };
  return <dialog ref={dlg} onClose={close}><div className="g"><h2>{market} 메시지에 붙여 넣을 문구</h2><textarea ref={box} rows={10} aria-label="문구" value={body} onChange={(e) => { setBody(e.target.value); setDone(""); }} />{done && <p className="done" role="status">{done}</p>}<div className="acts"><button className="btn" onClick={() => dlg.current?.close()}>닫기</button><button className="btn p" onClick={() => void copy()}>복사</button></div></div></dialog>;
}
