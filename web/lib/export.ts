// 내 기록을 엑셀에서 열 수 있는 표(CSV)로 묶는다.
import { MARKET, status } from "./order.ts";
import type { Order } from "./order.ts";
import { inWon } from "./revenue.ts";
import { ASK_STATE } from "./sell.ts";
import type { Inquiry, Product } from "./sell.ts";
import type { Template } from "./templates.ts";
import type { Entry } from "./zip.ts";

type Cell = string | number | null;
/** 고객이 쓴 글이 =, +, -, @로 시작하면 엑셀이 수식으로 실행하므로 앞에 작은따옴표를 붙인다. 숫자는 그대로 둔다. */
const cell = (v: Cell) => { if (typeof v === "number") return String(v); const s = v ?? "", t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export const csv = (rows: Cell[][]) => new TextEncoder().encode("\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n");
/** 시각을 보는 사람 기기의 날짜로 */
const day = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** 엑셀이 001을 1로 바꾸지 않게 */
const no = (n: string | null) => (n ? `${n}번` : "");
const yes = (b?: boolean) => (b ? "예시" : "");
export function makeExport(x: { orders: Order[]; products: Product[]; asks: Inquiry[]; templates: Template[] }): Entry[] {
  const name = (id: string | null) => x.products.find((p) => p.id === id)?.name ?? "";
  return [
    ["주문.csv", csv([["주문 이름", "마켓", "상태", "통화", "금액", "마감", "등록한 날", "납품한 날", "정산한 날", "수수료", "환불", "환전·지급 비용", "환율", "예상 정산액(원)", "작업 시간(분)", "스크립트", "실행 옵션", "남은 수정 횟수", "고객 요청", "내 메모", "예시"], ...x.orders.map((o) => [o.title, MARKET[o.market], status(o), o.currency, o.amount, o.due, day(o.created_at), day(o.delivered_at), o.settled_on, o.fee, o.refund, o.cost, o.rate, o.state === "done" ? inWon(o).net : null, o.minutes, no(o.script), o.args, o.revisions, o.request, o.memo, yes(o.sample)])])],
    ["상품.csv", csv([["상품", "마켓", "스크립트", "패키지", "가격", "작업 기간(일)", "수정 횟수", "포함되는 것", "예시"], ...x.products.flatMap((p) => p.packs.map((k) => [p.name, MARKET[p.market], no(p.script), k.name, k.price, k.days, k.revisions, k.items, yes(p.sample)]))])],
    ["문의.csv", csv([["문의", "마켓", "상태", "상품", "패키지", "견적 금액", "작업 기간(일)", "수정 횟수", "적은 날", "고객 문의", "예시"], ...x.asks.map((q) => [q.title, MARKET[q.market], ASK_STATE[q.state], name(q.product), q.pack, q.amount, q.days, q.revisions, day(q.created_at), q.request, yes(q.sample)])])],
    ["내 템플릿.csv", csv([["이름", "스크립트", "실행 옵션", "메모", "버전", "예시"], ...x.templates.map((t) => [t.name, no(t.script), t.args, t.note, t.version, yes(t.sample)])])],
  ];
}
