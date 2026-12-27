-- 자동손(PRJ-0187) 6단계: 내 상품과 고객 문의. 본인만 읽고 쓴다. 돈 단위는 마켓을 따른다(크몽 원, Fiverr 달러).
-- 문의가 수락되면 같은 id로 hand_orders에 주문이 생긴다. 두 번 눌러도 주문은 하나다.
create table public.hand_products (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  market text not null check (market in ('kmong', 'fiverr')),
  script text check (script ~ '^[0-9]{3}$'),
  args text not null default '' check (char_length(args) <= 1000),
  packs jsonb not null check (jsonb_typeof(packs) = 'array' and jsonb_array_length(packs) between 1 and 3 and char_length(packs::text) <= 6000),
  sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.hand_products is '자동손(PRJ-0187) 판매자가 파는 상품과 패키지 가격. 본인만 읽고 쓴다';
create table public.hand_inquiries (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  market text not null check (market in ('kmong', 'fiverr')),
  request text not null default '' check (char_length(request) <= 4000),
  product uuid references public.hand_products(id) on delete set null,
  pack text not null default '' check (char_length(pack) <= 20),
  amount numeric(12,2) check (amount > 0 and amount <= 1000000000),
  days smallint check (days between 1 and 365),
  revisions smallint not null default 1 check (revisions between 0 and 20),
  state text not null default 'new' check (state in ('new', 'quoted', 'won', 'lost')),
  sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint hand_inquiries_quoted check (state in ('new', 'lost') or (amount is not null and days is not null))
);
comment on table public.hand_inquiries is '자동손(PRJ-0187) 판매자가 옮겨 적은 고객 문의와 견적. 본인만 읽고 쓴다';
create index hand_products_owner on public.hand_products (owner);
create index hand_inquiries_owner on public.hand_inquiries (owner);
create index hand_inquiries_product on public.hand_inquiries (product) where product is not null;
alter table public.hand_products enable row level security;
alter table public.hand_inquiries enable row level security;
revoke all on public.hand_products, public.hand_inquiries from anon, authenticated;
grant select, insert, update, delete on public.hand_products, public.hand_inquiries to authenticated;
create policy hand_products_select on public.hand_products for select to authenticated using (owner = (select auth.uid()));
create policy hand_products_insert on public.hand_products for insert to authenticated with check (owner = (select auth.uid()));
create policy hand_products_update on public.hand_products for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy hand_products_delete on public.hand_products for delete to authenticated using (owner = (select auth.uid()));
create policy hand_inquiries_select on public.hand_inquiries for select to authenticated using (owner = (select auth.uid()));
create policy hand_inquiries_insert on public.hand_inquiries for insert to authenticated with check (owner = (select auth.uid()));
create policy hand_inquiries_update on public.hand_inquiries for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy hand_inquiries_delete on public.hand_inquiries for delete to authenticated using (owner = (select auth.uid()));

create function public.hand_products_touch() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.hand_products where owner = new.owner) >= 100 then
    raise exception 'HAND_QUOTA' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
create function public.hand_inquiries_touch() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.hand_inquiries where owner = new.owner) >= 1000 then
    raise exception 'HAND_QUOTA' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.hand_products_touch(), public.hand_inquiries_touch() from public, anon, authenticated;
create trigger hand_products_touch before insert or update on public.hand_products for each row execute function public.hand_products_touch();
create trigger hand_inquiries_touch before insert or update on public.hand_inquiries for each row execute function public.hand_inquiries_touch();
