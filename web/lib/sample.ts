// 눌러 보며 확인하는 예시. 모든 단계와 상태가 하나 이상 있고, 날짜는 넣는 날에 맞춘다. 사람과 회사는 지어낸 것이다.
import { addDays } from "./order.ts";
import type { Check, Order } from "./order.ts";
import { monthOf } from "./revenue.ts";
import type { Template } from "./templates.ts";

type NewOrder = Omit<Order, "created_at">;
type NewTemplate = Omit<Template, "created_at">;
const ALL: Check[] = ["in", "out", "env", "smp"];
export function makeSample(today: string, usd: number, id: () => string = () => crypto.randomUUID()): { templates: NewTemplate[]; orders: NewOrder[] } {
  const templates: NewTemplate[] = [
    { id: id(), name: "지점 매출 합치기", script: "001", args: "sample -o output/합계.csv", note: "매달 초에 오는 지점별 CSV를 한 파일로", version: 2, sample: true },
    { id: id(), name: "담당자별 매출 보고서", script: "011", args: "sample/sales.csv -o output/report.xlsx --group-col '담당자' --value-col '매출'", note: "", version: 1, sample: true },
  ];
  const [merge, report] = templates, at = (d: string) => `${d}T03:00:00.000Z`;
  const mk = (title: string, x: Partial<NewOrder>): NewOrder => ({ id: id(), title, market: "kmong", currency: "KRW", amount: 90000, due: today, request: "", memo: "", revisions: 1, step: 0, state: "open", checks: ALL, script: null, args: "", template: null, test: null, delivered_at: null, fee: null, cost: 0, refund: 0, minutes: null, rate: null, settled_on: null, sample: true, ...x });
  const use = (t: NewTemplate) => ({ script: t.script, args: t.args, template: t.id }), usdOf = { market: "fiverr" as const, currency: "USD" as const };
  const passed = (d: string, total: number, runs = 1) => ({ at: at(d), how: "app" as const, total, runs, failed: 0, kept: [] });
  // back달 전의 n일. 이번 달은 오늘을 넘지 않게 한다
  const on = (back: number, n: number) => { const d = `${monthOf(today, back)}-${String(n).padStart(2, "0")}`; return d > today ? today : d; };
  const done = (title: string, day: string, x: Partial<NewOrder>) => mk(title, { step: 4, state: "done", due: day, test: passed(day, 3), delivered_at: at(day), settled_on: day, ...x });
  return { templates, orders: [
    mk("거래처 CSV 글자 깨짐 수정", { due: addDays(today, 1), amount: 50000, checks: ["in", "out"], request: "거래처에서 받은 CSV를 엑셀로 열면 한글이 깨져요.\n파일은 30개 정도입니다.", memo: "재주문 고객. 지난번에도 빠른 답장을 좋아했음" }),
    mk("Fiverr: 견적서 PDF 합치기", { ...usdOf, due: addDays(today, 4), amount: 60, checks: [], request: "Please merge my quotation PDFs into one file, sorted by name." }),
    mk("담당자별 매출 요약 엑셀", { due: addDays(today, 3), amount: 120000, step: 1, ...use(report), request: "매출 CSV를 담당자별로 합계 내서 엑셀로 받고 싶어요." }),
    mk("사진 파일 이름 일괄 변경", { due: addDays(today, 5), amount: 50000, step: 1, request: "'초안'이라고 된 파일 이름을 '최종'으로 바꾸고 번호를 붙여 주세요." }),
    mk("지점별 매출 CSV 합치기", { step: 2, ...use(merge), request: "지점에서 온 11월 매출 CSV를 한 파일로 합쳐 주세요.\n어느 지점 것인지 알 수 있게 해 주세요." }),
    mk("회원 명단 중복 제거", { due: addDays(today, 2), amount: 70000, step: 3, script: "006", args: "sample/members.csv --keys '이메일' -o output", test: passed(today, 2, 2), revisions: 2, request: "이메일이 같은 회원은 하나만 남겨 주세요." }),
    mk("정산 내역 대조", { due: addDays(today, -1), amount: 150000, step: 4, script: "005", args: "sample/ours.csv sample/theirs.csv --key '거래번호' --amount '금액' -o output", test: passed(addDays(today, -1), 2), delivered_at: at(addDays(today, -1)), request: "우리 장부와 은행 내역이 다른 건만 뽑아 주세요." }),
    mk("Fiverr: 지점 리포트 자동화", { ...usdOf, due: addDays(today, -2), amount: 100, step: 4, ...use(report), test: passed(addDays(today, -2), 4, 4), delivered_at: at(addDays(today, -2)) }),
    mk("월간 보고서 파일 정리", { due: addDays(today, 7), amount: 80000, step: 1, state: "hold", script: "003", args: "sample --find '초안' --replace '최종' --number", request: "담당자가 휴가라 다음 주에 다시 연락하기로 했어요." }),
    mk("쇼핑몰 자동 로그인 수집", { due: addDays(today, 6), amount: 150000, state: "rejected", checks: [], request: "로그인해서 다른 회원 정보를 모아 주세요." }),
    done("10월 지점 매출 합치기", on(2, 14), { amount: 90000, fee: 18000, minutes: 95, ...use(merge) }),
    done("재고표 엑셀 요약", on(1, 8), { amount: 150000, fee: 30000, minutes: 130, ...use(report) }),
    done("Fiverr: 이미지 형식 변환", on(1, 21), { ...usdOf, amount: 80, fee: 16, cost: 1.5, rate: usd, minutes: 60, script: "137", args: "sample/images --to jpg -o converted_out --apply" }),
    done("11월 지점 매출 합치기", on(0, 3), { amount: 90000, fee: 18000, minutes: 40, ...use(merge) }),
    done("고객 명단 정리", on(0, 11), { amount: 70000, fee: 14000, refund: 20000, minutes: 75, script: "006", args: "sample/members.csv --keys '이메일' -o output", memo: "늦게 보내서 2만 원 환불함" }),
    done("Fiverr: 매출 보고서", on(0, 18), { ...usdOf, amount: 120, fee: 24, cost: 2, rate: usd, minutes: 70, ...use(report) }),
  ] };
}
