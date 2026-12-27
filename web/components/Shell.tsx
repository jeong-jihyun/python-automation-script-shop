"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { startAccount, useAccount } from "@/lib/account";
import { Icon } from "./icons";
import type { IconName } from "./icons";
import { useOrdersSync } from "@/lib/orders";

const TABS: [string, IconName, string][] = [["/", "home", "홈"], ["/sell", "sell", "판매"], ["/orders", "orders", "주문"], ["/templates", "templates", "템플릿"], ["/revenue", "revenue", "수익"], ["/me", "me", "마이"]];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname(), a = useAccount();
  useEffect(() => { void startAccount(); }, []);
  useOrdersSync();
  const add = a.step === "in" ? <Link className="who" href="/orders/new"><Icon name="plus" /><span>새 주문</span></Link> : null;
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href)) || (href === "/me" && (path === "/login" || path === "/privacy"));
  const who = a.step === "out" ? <Link className="who" href="/login">로그인</Link> : a.me ? <Link className="who" href="/me">{a.me.name}</Link> : null;
  return (
    <div className="app">
      <header className="top"><Link href="/" className="logo"><i><Icon name="hand" /></i>자동손</Link>{add ?? who}</header>
      <aside className="side">
        <Link href="/" className="logo" aria-label="자동손 홈"><i><Icon name="hand" /></i><span>자동손</span></Link>
        {add && <div className="side-add">{add}</div>}
        <nav aria-label="메뉴">{TABS.map(([href, icon, name]) => <Link key={href} href={href} aria-current={on(href) ? "page" : undefined}><Icon name={icon} /><span>{name}</span></Link>)}</nav>
        <div className="side-who">{who}</div>
      </aside>
      <main>{children}</main>
    </div>
  );
}
