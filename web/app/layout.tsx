import type { Metadata, Viewport } from "next";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { Shell } from "@/components/Shell";

export const metadata: Metadata = {
  title: { default: "자동손", template: "%s | 자동손" },
  description: "크몽·Fiverr에서 파이썬 자동화를 파는 1인 판매자의 주문, 테스트, 납품, 정산 도구",
};
export const viewport: Viewport = { themeColor: "#5A45E4", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body><Shell>{children}</Shell></body></html>;
}
