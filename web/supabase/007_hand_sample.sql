-- 자동손(PRJ-0187): 눌러 볼 수 있는 예시 주문과 템플릿. sample이 true인 것만 한 번에 지운다.
alter table public.hand_orders add column sample boolean not null default false;
alter table public.hand_templates add column sample boolean not null default false;
