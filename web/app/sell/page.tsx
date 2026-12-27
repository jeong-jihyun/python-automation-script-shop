"use client";
import { useEffect } from "react";
import { ProductDetail } from "@/components/Sell";
import { useSells } from "@/lib/sells";
export default function Products() {
  const first = useSells().products[0];
  useEffect(() => { document.title = "내 상품 | 자동손"; }, [first]);
  return first ? <ProductDetail id={first.id} /> : null;
}
