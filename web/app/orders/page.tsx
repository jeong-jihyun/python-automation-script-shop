"use client";
import { useEffect } from "react";
import { OrderDetail } from "@/components/OrderDetail";
import { search } from "@/lib/order";
import { useOrders } from "@/lib/orders";
/** 넓은 화면에서는 목록의 첫 주문을 바로 보여 준다(폰에서는 숨김) */
export default function Orders() {
  const { list, q, filter } = useOrders(), first = search(list, q, filter)[0];
  useEffect(() => { document.title = "주문 | 자동손"; }, [first]);
  return first ? <OrderDetail id={first.id} /> : null;
}
