import type { Metadata } from "next";
import { Ask } from "@/components/Ask";
import { Soon } from "@/components/Soon";
export const metadata: Metadata = { title: "주문" };
export default function Page() {
  return <><div><h1>주문</h1><p className="mut">크몽과 Fiverr 주문을 한곳에서 봅니다.</p></div><Ask /><Soon icon="orders" title="주문을 등록하고 단계대로 진행합니다" step={2} items={["주문 등록, 찾기, 상태별 보기", "시작 전에 확인할 네 가지 체크", "고객에게 물어볼 문구 복사"]} /></>;
}
