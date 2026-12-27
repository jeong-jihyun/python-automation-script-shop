"use client";
import { useParams } from "next/navigation";
import { ProductDetail } from "@/components/Sell";
export default function One() { return <ProductDetail id={useParams<{ id: string }>().id} />; }
