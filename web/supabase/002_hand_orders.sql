-- 자동손(PRJ-0187) 2단계: 주문. 본인만 읽고 쓴다.
-- 확인 네 가지(checks)를 모두 마쳐야 작업(step 1) 이상으로 갈 수 있다. 화면이 아니라 여기서 막는다.
create table public.hand_orders (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  market text not null check (market in ('kmong', 'fiverr')),
  currency text not null check (currency in ('KRW', 'USD')),
  amount numeric(12,2) not null check (amount > 0 and amount <= 1000000000),
  due date not null,
  step smallint not null default 0 check (step between 0 and 4),
  state text not null default 'open' check (state in ('open', 'hold', 'rejected', 'done')),
  checks text[] not null default '{}' check (checks <@ array['in', 'out', 'env', 'smp']),
  request text not null default '' check (char_length(request) <= 4000),
  memo text not null default '' check (char_length(memo) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hand_orders_ready check (step = 0 or checks @> array['in', 'out', 'env', 'smp'])
);
comment on table public.hand_orders is '자동손(PRJ-0187) 판매자가 직접 등록한 주문. 본인만 읽고 쓴다';
create index hand_orders_owner on public.hand_orders (owner, due);
alter table public.hand_orders enable row level security;
revoke all on public.hand_orders from anon, authenticated;
grant select, insert, update, delete on public.hand_orders to authenticated;
create policy hand_orders_select on public.hand_orders for select to authenticated using (owner = (select auth.uid()));
create policy hand_orders_insert on public.hand_orders for insert to authenticated with check (owner = (select auth.uid()));
create policy hand_orders_update on public.hand_orders for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy hand_orders_delete on public.hand_orders for delete to authenticated using (owner = (select auth.uid()));

create function public.hand_orders_touch() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.hand_orders where owner = new.owner) >= 2000 then
    raise exception 'HAND_QUOTA' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.hand_orders_touch() from public, anon, authenticated;
create trigger hand_orders_touch before insert or update on public.hand_orders for each row execute function public.hand_orders_touch();
