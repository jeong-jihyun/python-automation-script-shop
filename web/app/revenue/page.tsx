import type { Metadata } from "next";
import { Ask } from "@/components/Ask";
import { Soon } from "@/components/Soon";
export const metadata: Metadata = { title: "수익" };
export default function Page() {
  return <><div><h1>수익</h1><p className="mut">마켓 수수료를 뺀 예상 정산액을 봅니다.</p></div><Ask /><Soon icon="revenue" title="끝난 주문을 모아 계산합니다" step={5} items={["이번 달, 지난달, 전체", "수수료와 작업 시간", "시간 대비 좋은 작업 비교"]} /></>;
}
