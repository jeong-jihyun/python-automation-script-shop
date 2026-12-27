"use client";
import { usePathname } from "next/navigation";
import { SellList } from "@/components/Sell";
/** 폰은 목록과 상세를 번갈아, 넓은 화면은 나란히 보여 준다 */
export default function SellLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return <div className="pane" data-open={path !== "/sell" && path !== "/sell/asks"}><SellList /><div className="detail g">{children}</div></div>;
}
