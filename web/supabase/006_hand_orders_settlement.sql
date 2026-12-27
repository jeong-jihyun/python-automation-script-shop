-- 자동손(PRJ-0187) 5단계: 정산. 금액은 주문 통화(원 또는 달러) 그대로, 환율은 정산할 때 값을 주문마다 남긴다.
-- 예상 정산액 = amount - fee(마켓 수수료) - refund(환불) - cost(환전·지급 비용). 세금은 넣지 않는다.
alter table public.hand_orders
  add column fee numeric(12,2) check (fee >= 0),
  add column cost numeric(12,2) not null default 0 check (cost >= 0),
  add column refund numeric(12,2) not null default 0 check (refund >= 0),
  add column minutes integer check (minutes between 1 and 60000),
  add column rate numeric(8,2) check (rate between 1 and 10000),
  add column settled_on date,
  add constraint hand_orders_deduct check (coalesce(fee, 0) + cost + refund <= amount),
  add constraint hand_orders_settled check (state <> 'done' or (step = 4 and fee is not null and minutes is not null and settled_on is not null and (currency = 'KRW' or rate is not null)));
