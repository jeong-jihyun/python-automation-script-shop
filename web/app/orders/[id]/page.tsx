"use client";
import { useParams } from "next/navigation";
import { OrderDetail } from "@/components/OrderDetail";
export default function One() { return <OrderDetail id={useParams<{ id: string }>().id} />; }
