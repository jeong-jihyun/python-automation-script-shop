// 눌러 보며 확인하는 예시. 모든 단계와 상태가 하나 이상 있고, 날짜는 넣는 날에 맞춘다. 사람과 회사는 지어낸 것이다.
import { addDays } from "./order.ts";
import type { Check, Order } from "./order.ts";
import { monthOf } from "./revenue.ts";
import type { Inquiry, Product } from "./sell.ts";
import type { Template } from "./templates.ts";

type NewOrder = Omit<Order, "created_at">;
type NewTemplate = Omit<Template, "created_at">;
const ALL: Check[] = ["in", "out", "env", "smp"];
export function makeSample(today: string, usd: number, id: () => string = () => crypto.randomUUID()): { templates: NewTemplate[]; orders: NewOrder[]; products: Omit<Product, "created_at">[]; inquiries: Omit<Inquiry, "created_at">[] } {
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
  const products: Omit<Product, "created_at">[] = [
    { id: id(), name: "여러 엑셀·CSV 한 파일로 합치기", market: "kmong", script: "001", args: merge.args, sample: true, packs: [
      { name: "기본", price: 55000, days: 2, revisions: 1, items: "파일 합치기 1종\n윈도우 실행 파일과 사용법" }, { name: "표준", price: 120000, days: 4, revisions: 2, items: "파일 합치기와 정리 2종\n결과 파일 모양 맞춤\n윈도우 실행 파일과 사용법" }, { name: "고급", price: 250000, days: 7, revisions: 3, items: "합치기, 정리, 요약 보고서\n소스 코드 포함\n원격으로 설치 안내" }] },
    { id: id(), name: "Fiverr: 매출 엑셀 보고서 자동화", market: "fiverr", script: "011", args: report.args, sample: true, packs: [{ name: "기본", price: 60, days: 3, revisions: 1, items: "One report from one CSV" }, { name: "표준", price: 120, days: 5, revisions: 2, items: "Up to 3 reports\nCharts included" }] },
  ];
  const ask = (title: string, x: Partial<Inquiry>): Omit<Inquiry, "created_at"> => ({ id: id(), title, market: "kmong", request: "", product: products[0].id, pack: "", amount: null, days: null, revisions: 1, state: "new", sample: true, ...x });
  const inquiries = [
    ask("매장 12곳 일일 매출 합치기", { request: "매장 12곳에서 매일 엑셀을 보내 줍니다.\n한 파일로 합치고 매장 이름이 보이게 할 수 있나요? 비용도 알려 주세요." }),
    ask("PDF 계약서에서 날짜 뽑기", { product: null, request: "PDF 계약서 200개에서 계약일만 엑셀로 정리하고 싶어요." }),
    ask("Fiverr: monthly sales report", { market: "fiverr", product: products[1].id, pack: "표준", amount: 120, days: 5, revisions: 2, state: "quoted", request: "I need a monthly Excel report from my sales CSV." }),
    ask("홈페이지 전체 제작", { product: null, state: "lost", request: "쇼핑몰 홈페이지를 만들어 주세요." }),
  ];
  return { templates, products, inquiries, orders: [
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
