// 주문 계산 규칙. 화면과 떼어 두어 시험(tests/order.test.ts)으로 확인한다.
export type Market = "kmong" | "fiverr";
export type Check = "in" | "out" | "env" | "smp";
export type State = "open" | "hold" | "rejected" | "done";
export type Draft = { title: string; market: Market; currency: "KRW" | "USD"; amount: number; due: string; request: string; memo: string; revisions: number };
/** 샘플 테스트 기록. total 고객 샘플 수 / runs 실행 횟수 / failed 오류로 멈춘 횟수 / kept 우리 샘플을 설정 파일로 쓴 자리. 고객 파일 이름은 담지 않는다. */
export type Test = { at: string; how: "app" | "pc"; total: number; runs: number; failed: number; kept: string[] };
export type Order = Draft & { id: string; step: number; state: State; checks: Check[]; script: string | null; args: string; template: string | null; test: Test | null; delivered_at: string | null; fee: number | null; cost: number; refund: number; minutes: number | null; rate: number | null; settled_on: string | null; sample: boolean; created_at: string };

export const MARKET: Record<Market, string> = { kmong: "크몽", fiverr: "Fiverr" };
export const STEPS = ["요구 확인", "작업", "테스트", "납품", "정산"];
export const CHECKS: { id: Check; name: string; label: string; ask: string }[] = [
  { id: "in", name: "입력 파일", label: "입력 파일 종류와 개수", ask: "처리할 파일의 종류와 대략의 개수" },
  { id: "out", name: "결과 파일", label: "결과 파일 모양", ask: "원하시는 결과 파일의 모양 (예시가 있으면 함께)" },
  { id: "env", name: "실행할 PC", label: "실행할 PC (윈도우·맥, 파이썬 유무)", ask: "실행하실 PC (윈도우 또는 맥, 파이썬 설치 여부)" },
  { id: "smp", name: "샘플 파일", label: "샘플 파일", ask: "샘플 파일 1개 이상 (개인정보는 가려 주세요)" },
];
export const FILTERS = ["전체", ...STEPS, "보류", "완료", "거절"] as const;
export type Filter = (typeof FILTERS)[number];

const DAY = 86400000;
const utc = (s: string) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (s: string, n: number) => new Date(utc(s) + n * DAY).toISOString().slice(0, 10);
export const daysLeft = (due: string, today: string) => Math.round((utc(due) - utc(today)) / DAY);
export const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(utc(s)) && new Date(utc(s)).toISOString().slice(0, 10) === s;

export const money = (o: Pick<Order, "amount" | "currency">) => o.currency === "USD" ? `$${o.amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}` : `${o.amount.toLocaleString("ko-KR")}원`;
export const missing = (o: Pick<Order, "checks">) => CHECKS.filter((c) => !o.checks.includes(c.id));
export const active = (o: Order) => o.state === "open";
export const status = (o: Order) => o.state === "hold" ? "보류" : o.state === "rejected" ? "거절" : o.state === "done" ? "완료" : STEPS[o.step];
export type Tone = "red" | "amber" | "plain";
/** 끝났거나 멈춘 주문은 마감을 재촉하지 않는다 */
export function dueText(o: Order, today: string): { text: string; tone: Tone } | null {
  if (!active(o) || o.step === 4) return null; // 납품을 마쳤으면 마감은 지난 일이다
  const n = daysLeft(o.due, today);
  return n < 0 ? { text: `${-n}일 지남`, tone: "red" } : n === 0 ? { text: "오늘 마감", tone: "red" } : n === 1 ? { text: "내일 마감", tone: "amber" } : { text: `${n}일 남음`, tone: n === 2 ? "amber" : "plain" };
}
export function nextAction(o: Order): string {
  if (o.step === 0) { const m = missing(o); return m.length ? `${m.map((c) => c.name).join(", ")} 확인하기` : "작업 시작하기"; }
  return ["", o.script ? "스크립트 설정하기" : "스크립트 고르기", o.test?.failed ? "테스트 오류 고치기" : "샘플로 테스트하기", "납품 묶음 만들기", "정산 금액 적기"][o.step];
}
/** 마감이 빠른 순, 같으면 먼저 등록한 순. 납품하고 정산만 남은 것은 뒤로 */
export const byDue = (a: Order, b: Order) => Number(a.step === 4) - Number(b.step === 4) || a.due.localeCompare(b.due) || a.created_at.localeCompare(b.created_at);
/** 진행 중인 것 먼저(마감 순), 그다음 멈추거나 끝난 것(최근 순) */
export const sorted = (l: Order[]) => [...l.filter(active).sort(byDue), ...l.filter((o) => !active(o)).sort((a, b) => b.due.localeCompare(a.due))];
export const inFilter = (o: Order, f: Filter) => f === "전체" || status(o) === f;
export function search(l: Order[], q: string, f: Filter) {
  const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return sorted(l).filter((o) => inFilter(o, f) && w.every((x) => `${o.title} ${MARKET[o.market]} ${o.request}`.toLowerCase().includes(x)));
}
export const askText = (o: Order) => `안녕하세요. 정확하게 만들어 드리려고 아래 내용을 여쭙습니다.\n\n${missing(o).map((c) => `- ${c.ask}`).join("\n")}\n\n보내 주시면 확인하고 바로 시작하겠습니다.`;
export const REJECT = `안녕하세요. 문의 주셔서 감사합니다.\n\n요청하신 작업은 로그인이나 보안을 우회하거나, 약관에서 막은 수집, 다른 사람의 개인정보를 다루는 내용이 있어 도와드리기 어렵습니다.\n\n직접 내려받으신 파일을 합치거나 정리하는 작업은 가능하니 필요하시면 말씀해 주세요.`;

export const giveText = (o: Order) => `안녕하세요. 요청하신 작업을 마쳤습니다.\n\n${o.test?.how === "app" && o.test.total ? `보내 주신 샘플 ${o.test.total}개로 실행해 결과를 확인했습니다.\n` : ""}압축을 풀고 '사용법.txt'를 먼저 읽어 주세요. 처리할 파일을 '넣을파일' 폴더에 넣고 '실행.bat'을 두 번 누르면 '결과' 폴더에 결과가 생깁니다.\n\n${o.revisions ? `수정은 ${o.revisions}회까지 가능합니다. ` : ""}궁금한 점은 편하게 메시지 주세요.`;

export type Form = { revisions: string;  title: string; market: Market; amount: string; due: string; request: string; memo: string };
export type Errors = Partial<Record<keyof Form, string>>;
export function readForm(f: Form, today: string, before?: Order): { draft: Draft; errors: Errors } {
  const errors: Errors = {}, title = f.title.trim(), usd = f.market === "fiverr", amount = Number(f.amount.replace(/[,\s$₩원]/g, "") || NaN);
  if (!title) errors.title = "주문 이름을 적어 주세요"; else if (title.length > 80) errors.title = "80자까지 적을 수 있어요";
  if (!(amount > 0)) errors.amount = "금액을 숫자로 적어 주세요"; else if (amount > 1e9) errors.amount = "금액을 다시 확인해 주세요";
  else if (!usd && !Number.isInteger(amount)) errors.amount = "원 단위로 적어 주세요";
  if (!errors.amount && before && amount < (before.fee ?? 0) + before.cost + before.refund) errors.amount = "정산에 적은 수수료와 비용보다 커야 해요";
  if (!isDate(f.due)) errors.due = "마감 날짜를 골라 주세요";
  else if (f.due !== before?.due && daysLeft(f.due, today) < 0) errors.due = "오늘이나 그 뒤 날짜를 골라 주세요";
  else if (daysLeft(f.due, today) > 366) errors.due = "1년 안의 날짜를 골라 주세요";
  if (f.request.length > 4000) errors.request = "4,000자까지 적을 수 있어요";
  if (f.memo.length > 2000) errors.memo = "2,000자까지 적을 수 있어요";
  return { errors, draft: { title, market: f.market, currency: usd ? "USD" : "KRW", amount: Math.round(amount * 100) / 100, due: f.due, request: f.request.trim(), memo: f.memo.trim(), revisions: Math.min(20, Math.max(0, Math.round(Number(f.revisions)) || 0)) } };
}
