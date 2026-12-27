-- 자동손(PRJ-0187) 3단계: 스크립트별 마지막 실행 결과와 시각. 넣은 파일이나 실행 내용은 저장하지 않는다. 본인만 읽고 쓴다.
create table public.hand_runs (
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  script text not null check (script ~ '^[0-9]{3}$'),
  result text not null check (result in ('ok', 'check', 'error')),
  ran_at timestamptz not null default now(),
  primary key (owner, script)
);
comment on table public.hand_runs is '자동손(PRJ-0187) 스크립트별 마지막 실행 결과와 시각. 본인만 읽고 쓴다';
alter table public.hand_runs enable row level security;
revoke all on public.hand_runs from anon, authenticated;
grant select, insert, update, delete on public.hand_runs to authenticated;
create policy hand_runs_select on public.hand_runs for select to authenticated using (owner = (select auth.uid()));
create policy hand_runs_insert on public.hand_runs for insert to authenticated with check (owner = (select auth.uid()));
create policy hand_runs_update on public.hand_runs for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy hand_runs_delete on public.hand_runs for delete to authenticated using (owner = (select auth.uid()));
