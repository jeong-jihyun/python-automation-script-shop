"use client";
import { useParams } from "next/navigation";
import { OrderDetail } from "@/components/OrderDetail";
import { OrderForm } from "@/components/OrderForm";
import { useOrders } from "@/lib/orders";
export default function Edit() {
  const { id } = useParams<{ id: string }>(), o = useOrders().list.find((x) => x.id === id);
  return o ? <OrderForm key={id} order={o} /> : <OrderDetail id={id} />;
}
