// 상품과 문의 계산 규칙. 화면과 떼어 두어 시험(tests/sell.test.ts)으로 확인한다.
import { addDays, money } from "./order.ts";
import type { Draft, Market } from "./order.ts";

export type Pack = { name: string; price: number; days: number; revisions: number; items: string };
export type Product = { id: string; name: string; market: Market; script: string | null; args: string; packs: Pack[]; sample: boolean; created_at: string };
export type AskState = "new" | "quoted" | "won" | "lost";
export type Inquiry = { id: string; title: string; market: Market; request: string; product: string | null; pack: string; amount: number | null; days: number | null; revisions: number; state: AskState; sample: boolean; created_at: string };

export const PACKS = ["기본", "표준", "고급"];
export const ASK_STATE: Record<AskState, string> = { new: "답장 전", quoted: "답 기다림", won: "주문됨", lost: "안 함" };
export const currencyOf = (m: Market) => (m === "fiverr" ? "USD" as const : "KRW" as const);
export const price = (m: Market, amount: number) => money({ amount, currency: currencyOf(m) });
const num = (s: string) => Number(s.replace(/[,\s$₩원]/g, "") || NaN);
function badPrice(s: string, m: Market) { const n = num(s); return !(n > 0) ? "금액을 숫자로 적어 주세요" : n > 1e9 ? "금액을 다시 확인해 주세요" : m === "kmong" && !Number.isInteger(n) ? "원 단위로 적어 주세요" : ""; }
const badDays = (s: string) => { const n = num(s); return Number.isInteger(n) && n >= 1 && n <= 365 ? "" : "1일부터 365일 사이로 적어 주세요"; };
const cents = (n: number) => Math.round(n * 100) / 100;

export type PackForm = { price: string; days: string; revisions: string; items: string };
export type ProductForm = { name: string; market: Market; packs: PackForm[] };
export const startProduct = (p: Product | undefined, market: Market): ProductForm => ({ name: p?.name ?? "", market: p?.market ?? market, packs: PACKS.map((n, i) => { const x = p?.packs.find((y) => y.name === n); return { price: x ? String(x.price) : "", days: x ? String(x.days) : "", revisions: String(x?.revisions ?? i + 1), items: x?.items ?? "" }; }) });
/** 첫 패키지는 꼭 적고, 나머지는 비워 두면 만들지 않는다. 오류의 이름은 name, price0, days0처럼 칸과 순서를 붙인 것. */
export function readProduct(f: ProductForm): { errors: Record<string, string>; value: Pick<Product, "name" | "market" | "packs"> } {
  const errors: Record<string, string> = {}, name = f.name.trim(), packs: Pack[] = [];
  if (!name) errors.name = "상품 이름을 적어 주세요";
  f.packs.forEach((p, i) => {
    if (i && !p.price.trim() && !p.days.trim() && !p.items.trim()) return;
    const a = badPrice(p.price, f.market), b = badDays(p.days); if (a) errors[`price${i}`] = a; if (b) errors[`days${i}`] = b;
    packs.push({ name: PACKS[i], price: cents(num(p.price)), days: num(p.days), revisions: Number(p.revisions), items: p.items.trim() });
  });
  return { errors, value: { name, market: f.market, packs } };
}
export type QuoteForm = { pack: string; amount: string; days: string; revisions: string };
export const startQuote = (q: Inquiry): QuoteForm => ({ pack: q.pack, amount: q.amount === null ? "" : String(q.amount), days: q.days === null ? "" : String(q.days), revisions: String(q.revisions) });
export const fromPack = (p: Pack): QuoteForm => ({ pack: p.name, amount: String(p.price), days: String(p.days), revisions: String(p.revisions) });
export function readQuote(f: QuoteForm, market: Market) {
  const errors: Partial<Record<"amount" | "days", string>> = {}, a = badPrice(f.amount, market), d = badDays(f.days); if (a) errors.amount = a; if (d) errors.days = d;
  return { errors, value: { pack: f.pack, amount: cents(num(f.amount)), days: num(f.days), revisions: Number(f.revisions) } };
}
export function quoteText(q: Pick<Inquiry, "title" | "market">, v: { pack: string; amount: number; days: number; revisions: number }, p?: Product) {
  const items = p?.packs.find((x) => x.name === v.pack)?.items.split("\n").map((x) => x.trim()).filter(Boolean) ?? [];
  return `안녕하세요. 문의 주셔서 감사합니다. 요청하신 작업을 아래와 같이 도와드릴 수 있습니다.\n\n- 작업: ${q.title}\n- 금액: ${price(q.market, v.amount)}\n- 기간: 결제와 파일을 받은 날부터 ${v.days}일\n- 수정: ${v.revisions ? `${v.revisions}회` : "포함되지 않음"}${items.length ? `\n\n포함되는 것\n${items.map((x) => `- ${x.replace(/^[-•]\s*/, "")}`).join("\n")}` : ""}\n\n괜찮으시면 ${q.market === "fiverr" ? "Fiverr" : "크몽"}에서 결제해 주세요. 바로 시작하겠습니다.`;
}
/** 답장할 것 먼저, 그다음 기다리는 것, 끝난 것. 같은 상태면 새것 먼저 */
const RANK: Record<AskState, number> = { new: 0, quoted: 1, won: 2, lost: 2 };
export const sortAsks = (l: Inquiry[]) => [...l].sort((a, b) => RANK[a.state] - RANK[b.state] || b.created_at.localeCompare(a.created_at));
/** 수락한 문의를 주문으로. 마감은 오늘부터 약속한 날수 뒤, 스크립트는 상품에 정해 둔 것 */
export const toOrder = (q: Inquiry, v: { amount: number; days: number; revisions: number }, p: Product | undefined, today: string): Draft & { id: string; script: string | null; args: string; sample: boolean } =>
  ({ id: q.id, title: q.title, market: q.market, currency: currencyOf(q.market), amount: v.amount, due: addDays(today, v.days), request: q.request, memo: "", revisions: v.revisions, script: p?.script ?? null, args: p?.args ?? "", sample: q.sample });
