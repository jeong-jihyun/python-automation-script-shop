"use client";
import { useParams } from "next/navigation";
import { ProductEdit } from "@/components/Sell";
export default function One() { return <ProductEdit id={useParams<{ id: string }>().id} />; }
