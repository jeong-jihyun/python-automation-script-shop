"use client";
import { useParams } from "next/navigation";
import { AskEdit } from "@/components/Sell";
export default function One() { return <AskEdit id={useParams<{ id: string }>().id} />; }
