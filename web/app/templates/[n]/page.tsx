import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScriptDetail } from "@/components/Templates";
import { SCRIPTS, scriptOf } from "@/lib/library";
type P = { params: Promise<{ n: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => SCRIPTS.map(({ n }) => ({ n }));
export async function generateMetadata({ params }: P): Promise<Metadata> { const s = scriptOf((await params).n); return { title: s?.title, description: s?.desc }; }
export default async function One({ params }: P) { const { n } = await params; if (!scriptOf(n)) notFound(); return <ScriptDetail key={n} n={n} />; }
