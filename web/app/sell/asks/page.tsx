"use client";
import { useEffect, useRef } from "react";
import { AskDetail } from "@/components/Sell";
import { sortAsks } from "@/lib/sell";
import { useSells } from "@/lib/sells";
export default function Asks() {
  // 견적을 보내면 순서가 바뀌므로, 보고 있던 문의를 그대로 둔다
  const asks = useSells().asks, seen = useRef(""), first = asks.find((q) => q.id === seen.current) ?? sortAsks(asks)[0];
  useEffect(() => { seen.current = first?.id ?? ""; }, [first]);
  useEffect(() => { document.title = "문의·견적 | 자동손"; }, [first]);
  return first ? <AskDetail id={first.id} /> : null;
}
