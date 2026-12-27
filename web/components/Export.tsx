"use client";
import { useState } from "react";
import { useAccount } from "@/lib/account";
import { makeExport } from "@/lib/export";
import { useOrders, useToday } from "@/lib/orders";
import { useSells } from "@/lib/sells";
import { useTemplates } from "@/lib/templates";
import { saveFile, zip } from "@/lib/zip";
/** 저장한 기록을 표로 내려받기. 네 가지를 모두 불러온 뒤에만 누를 수 있어 빠진 채로 받지 않는다. */
export function ExportBox() {
  const a = useAccount(), o = useOrders(), s = useSells(), t = useTemplates(), today = useToday(), [name, setName] = useState("");
  if (a.step !== "in") return null;
  const loads = [o.load, s.load, t.load], ok = loads.every((x) => x === "ok"), n = o.list.length + s.products.length + s.asks.length + t.list.length;
  const get = () => { const f = `자동손 기록 ${today}.zip`; saveFile(f, zip(makeExport({ orders: o.list, products: s.products, asks: s.asks, templates: t.list }))); setName(f); };
  return <section className="card g"><h2>내 기록 내려받기</h2><p>주문, 상품, 문의, 내 템플릿을 엑셀에서 열 수 있는 표로 받습니다. 고객 요청 내용도 들어 있으니 다른 사람에게 보낼 때 조심하세요.</p>
    <button className="btn" disabled={!ok || !n || !today} onClick={get}>{loads.includes("error") ? "불러오지 못했어요" : !ok ? "불러오는 중" : n ? "내려받기 (zip)" : "아직 저장한 기록이 없어요"}</button>{name && <p className="done" role="status">{name}을 받았어요.</p>}</section>;
}
