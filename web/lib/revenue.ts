// 정산과 수익 계산. 화면과 떼어 두어 시험(tests/revenue.test.ts)으로 확인한다.
import { isDate } from "./order.ts";
import type { Order } from "./order.ts";

export type Settle = { fee: number; cost: number; refund: number; minutes: number; rate: number | null; settled_on: string };
export type SettleForm = { fee: string; cost: string; refund: string; h: string; m: string; rate: string; day: string };
export type SettleErrors = Partial<Record<"fee" | "cost" | "refund" | "time" | "rate" | "day" | "sum", string>>;
const num = (s: string) => { const t = s.replace(/[,\s$₩원]/g, ""); return t === "" ? NaN : Number(t); };
const cents = (n: number) => Math.round(n * 100) / 100;

export function readSettle(f: SettleForm, o: Pick<Order, "amount" | "currency">, today: string): { errors: SettleErrors; value: Settle } {
  const errors: SettleErrors = {}, usd = o.currency === "USD", fee = num(f.fee), cost = f.cost.trim() ? num(f.cost) : 0, refund = f.refund.trim() ? num(f.refund) : 0, h = f.h.trim() ? num(f.h) : 0, m = f.m.trim() ? num(f.m) : 0, rate = num(f.rate), minutes = Math.round(h * 60 + m);
  for (const [k, v] of [["fee", fee], ["cost", cost], ["refund", refund]] as const) if (!(v >= 0)) errors[k] = k === "fee" ? "수수료를 숫자로 적어 주세요. 없으면 0" : "숫자로 적어 주세요"; else if (!usd && !Number.isInteger(v)) errors[k] = "원 단위로 적어 주세요";
  if (!errors.fee && !errors.cost && !errors.refund && cents(fee + cost + refund) > o.amount) errors.sum = "빼는 금액의 합이 주문 금액보다 커요";
  if (!(h >= 0 && m >= 0) || !(minutes >= 1)) errors.time = "작업한 시간을 적어 주세요"; else if (minutes > 60000) errors.time = "1,000시간까지 적을 수 있어요";
  if (usd && !(rate >= 1 && rate <= 10000)) errors.rate = "환율은 1부터 10,000 사이로 적어 주세요";
  if (!isDate(f.day)) errors.day = "날짜를 골라 주세요"; else if (today && f.day > today) errors.day = "오늘이나 그 전 날짜를 골라 주세요";
  return { errors, value: { fee: cents(fee), cost: cents(cost), refund: cents(refund), minutes, rate: usd ? cents(rate) : null, settled_on: f.day } };
}
export const startSettle = (o: Order, usdRate: number, today: string): SettleForm => ({ fee: o.fee === null ? "" : String(o.fee), cost: o.cost ? String(o.cost) : "", refund: o.refund ? String(o.refund) : "", h: o.minutes ? String(Math.floor(o.minutes / 60)) : "", m: o.minutes ? String(o.minutes % 60) : "", rate: String(o.rate ?? usdRate), day: o.settled_on ?? today });
/** 같은 마켓에서 가장 최근에 정산한 주문의 수수료 비율. 정해진 요율을 짐작해 넣지 않고 내 기록만 쓴다. 예시와 실제는 섞지 않는다. */
export function lastFee(list: Order[], o: Order): number | null {
  const x = list.filter((y) => y.id !== o.id && y.sample === o.sample && y.state === "done" && y.market === o.market && y.fee !== null && y.amount > 0).sort((a, b) => (b.settled_on ?? "").localeCompare(a.settled_on ?? ""))[0];
  return x ? x.fee! / x.amount : null;
}
export const feeOf = (o: Pick<Order, "amount" | "currency">, ratio: number) => o.currency === "USD" ? cents(o.amount * ratio) : Math.round(o.amount * ratio);

export const PERIODS = ["이번 달", "지난달", "전체"] as const;
export type Period = (typeof PERIODS)[number];
export const monthOf = (today: string, back = 0) => { const [y, m] = today.split("-").map(Number); return new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7); };
export const inPeriod = (o: Order, p: Period, today: string) => o.state === "done" && !!o.settled_on && (p === "전체" || o.settled_on.startsWith(monthOf(today, p === "지난달" ? 1 : 0)));

/** 원으로 바꾼 값. 항목마다 먼저 반올림해서, 화면의 줄을 더하고 빼면 합계와 꼭 맞는다. */
export function inWon(o: Order) {
  const w = (n: number) => Math.round(n * (o.currency === "USD" ? o.rate ?? 0 : 1)), gross = w(o.amount), fee = w(o.fee ?? 0), refund = w(o.refund), cost = w(o.cost);
  return { gross, fee, refund, cost, net: Math.max(0, gross - fee - refund - cost), minutes: o.minutes ?? 0 };
}
export function total(l: Order[]) {
  const t = { count: l.length, gross: 0, fee: 0, refund: 0, cost: 0, net: 0, minutes: 0 };
  for (const o of l) { const x = inWon(o); t.gross += x.gross; t.fee += x.fee; t.refund += x.refund; t.cost += x.cost; t.net += x.net; t.minutes += x.minutes; }
  return t;
}
export const perHour = (t: { net: number; minutes: number }) => t.minutes ? Math.round((t.net * 60) / t.minutes) : 0;
/** 묶어서 시간당 금액이 큰 순 */
export function byWork(l: Order[], name: (o: Order) => string) {
  const m = new Map<string, Order[]>(); for (const o of l) m.set(name(o), [...(m.get(name(o)) ?? []), o]);
  return [...m].map(([k, v]) => ({ name: k, ...total(v), hour: perHour(total(v)) })).sort((a, b) => b.hour - a.hour);
}
export const months = (l: Order[], today: string, n = 6) => Array.from({ length: n }, (_, i) => { const k = monthOf(today, n - 1 - i); return { month: k, ...total(l.filter((o) => o.state === "done" && o.settled_on?.startsWith(k))) }; });
export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
export const timeText = (m: number) => [m >= 60 && `${Math.floor(m / 60).toLocaleString("ko-KR")}시간`, (m % 60 || m < 60) && `${m % 60}분`].filter(Boolean).join(" ");
