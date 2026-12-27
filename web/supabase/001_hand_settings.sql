-- 자동손(PRJ-0187): 로그인한 판매자의 기본값. 공용 DB(noshow-zero)를 함께 쓰므로 이름은 모두 hand_로 시작한다.
create table public.hand_settings (
  owner uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  market text not null default 'kmong' check (market in ('kmong', 'fiverr')),
  usd_rate numeric(8,2) not null default 1400 check (usd_rate between 1 and 10000),
  due_alert boolean not null default true,
  updated_at timestamptz not null default now()
);
comment on table public.hand_settings is '자동손(PRJ-0187) 판매자 기본값. 본인만 읽고 쓴다';
alter table public.hand_settings enable row level security;
revoke all on public.hand_settings from anon, authenticated;
grant select, insert, update, delete on public.hand_settings to authenticated;
create policy hand_settings_select on public.hand_settings for select to authenticated using (owner = (select auth.uid()));
create policy hand_settings_insert on public.hand_settings for insert to authenticated with check (owner = (select auth.uid()));
create policy hand_settings_update on public.hand_settings for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy hand_settings_delete on public.hand_settings for delete to authenticated using (owner = (select auth.uid()));
