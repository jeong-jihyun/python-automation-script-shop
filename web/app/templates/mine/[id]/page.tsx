"use client";
import { useParams } from "next/navigation";
import { TemplateDetail } from "@/components/Templates";
export default function One() { return <TemplateDetail id={useParams<{ id: string }>().id} />; }
