-- 자동손(PRJ-0187) 4단계: 샘플 테스트 기록, 남은 수정 횟수, 납품한 때.
-- 테스트에서 실패가 0이어야 납품(step 3) 이상으로 갈 수 있다. 고객 파일 이름과 내용은 저장하지 않는다.
alter table public.hand_orders
  add column test jsonb check (test is null or (jsonb_typeof(test) = 'object' and pg_column_size(test) < 4000)),
  add column revisions smallint not null default 1 check (revisions between 0 and 20),
  add column delivered_at timestamptz,
  add constraint hand_orders_tested check (step < 3 or coalesce((test->>'failed')::int, 1) = 0);

-- 스크립트나 옵션을 바꾸면 앞의 테스트 기록은 쓸 수 없으므로 지운다
create or replace function public.hand_orders_touch() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.hand_orders where owner = new.owner) >= 2000 then
    raise exception 'HAND_QUOTA' using errcode = 'P0001';
  end if;
  if tg_op = 'UPDATE' and (new.script is distinct from old.script or new.args is distinct from old.args) and new.test is not distinct from old.test then
    new.test := null;
  end if;
  new.updated_at := now();
  return new;
end $$;
