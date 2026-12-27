import type { Metadata } from "next";
import { Revenue } from "@/components/Revenue";
export const metadata: Metadata = { title: "수익" };
export default function Page() { return <><div><h1>수익</h1><p className="mut">마켓 수수료를 뺀 예상 정산액을 봅니다.</p></div><Revenue /></>; }
