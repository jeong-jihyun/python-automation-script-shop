import type { Metadata } from "next";
import { Ask } from "@/components/Ask";
import { Soon } from "@/components/Soon";
export const metadata: Metadata = { title: "템플릿" };
export default function Page() {
  return <><div><h1>템플릿</h1><p className="mut">자주 오는 작업을 저장해 두고 다시 씁니다.</p></div><Ask /><Soon icon="templates" title="파이썬 스크립트 190개를 담습니다" step={3} items={["184개는 앱에서 바로 실행", "내 파일로 돌려 보고 결과 미리 보기", "내 템플릿으로 저장"]} /></>;
}
