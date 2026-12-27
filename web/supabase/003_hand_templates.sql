-- 자동손(PRJ-0187) 3단계: 내 템플릿(스크립트 번호 + 자주 쓰는 실행 옵션)과, 주문에 쓸 스크립트. 본인만 읽고 쓴다.
create table public.hand_templates (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  script text not null check (script ~ '^[0-9]{3}$'),
  args text not null default '' check (char_length(args) <= 1000),
  note text not null default '' check (char_length(note) <= 500),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.hand_templates is '자동손(PRJ-0187) 내 템플릿: 스크립트 번호와 자주 쓰는 실행 옵션. 본인만 읽고 쓴다';
create index hand_templates_owner on public.hand_templates (owner);
alter table public.hand_templates enable row level security;
revoke all on public.hand_templates from anon, authenticated;
grant select, insert, update, delete on public.hand_templates to authenticated;
create policy hand_templates_select on public.hand_templates for select to authenticated using (owner = (select auth.uid()));
create policy hand_templates_insert on public.hand_templates for insert to authenticated with check (owner = (select auth.uid()));
create policy hand_templates_update on public.hand_templates for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy hand_templates_delete on public.hand_templates for delete to authenticated using (owner = (select auth.uid()));

create function public.hand_templates_touch() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.hand_templates where owner = new.owner) >= 200 then
    raise exception 'HAND_QUOTA' using errcode = 'P0001';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke all on function public.hand_templates_touch() from public, anon, authenticated;
create trigger hand_templates_touch before insert or update on public.hand_templates for each row execute function public.hand_templates_touch();

-- 주문에 쓸 스크립트와 옵션. 스크립트를 골라야 테스트(step 2) 이상으로 갈 수 있다.
alter table public.hand_orders
  add column script text check (script ~ '^[0-9]{3}$'),
  add column args text not null default '' check (char_length(args) <= 1000),
  add column template uuid references public.hand_templates(id) on delete set null,
  add constraint hand_orders_script check (step < 2 or script is not null);
create index hand_orders_template on public.hand_orders (template) where template is not null;
