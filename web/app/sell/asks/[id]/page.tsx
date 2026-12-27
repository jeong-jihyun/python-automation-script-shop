"use client";
import { useParams } from "next/navigation";
import { AskDetail } from "@/components/Sell";
export default function One() { return <AskDetail id={useParams<{ id: string }>().id} />; }
