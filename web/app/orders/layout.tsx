"use client";
import { usePathname } from "next/navigation";
import { OrderList } from "@/components/Orders";
/** 폰은 목록과 상세를 번갈아, 넓은 화면은 나란히 보여 준다 */
export default function OrdersLayout({ children }: { children: React.ReactNode }) {
  return <div className="pane" data-open={usePathname() !== "/orders"}><OrderList /><div className="detail g">{children}</div></div>;
}
