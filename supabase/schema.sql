-- 루틴 퀘스트 크루(친구) 서버 설정
-- Supabase 대시보드 → SQL Editor 에 전체를 붙여넣고 Run 한 번이면 끝.
-- 다시 실행해도 안전하도록 작성함.

-- ============ 테이블 ============

create table if not exists public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 20),
  code text not null unique,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  crew_id uuid references public.crews on delete set null,
  nickname text not null check (char_length(nickname) between 1 and 12),
  avatar jsonb not null default '{}'::jsonb,   -- 꾸미기·레벨 (리더보드 그림용)
  level int not null default 1,
  updated_at timestamptz not null default now()
);

-- 하루 요약만 올라감 (퀘스트 이름·시간 기록 같은 자세한 내용은 올리지 않음)
create table if not exists public.daily_stats (
  user_id uuid not null references public.members on delete cascade,
  crew_id uuid not null references public.crews on delete cascade,
  day date not null,
  done int not null default 0,
  goal int not null default 5,
  achieved boolean not null default false,
  streak int not null default 0,
  xp int not null default 0,
  focus_min int not null default 0,
  woke boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.gifts (
  id bigint generated always as identity primary key,
  crew_id uuid not null references public.crews on delete cascade,
  from_id uuid not null references public.members on delete cascade,
  to_id uuid not null references public.members on delete cascade,
  kind text not null check (kind in ('cheer', 'coin', 'potion')),
  amount int not null default 0,
  message text check (char_length(message) <= 60),
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists gifts_to_idx on public.gifts (to_id, claimed_at);
create index if not exists stats_crew_day_idx on public.daily_stats (crew_id, day);

-- ============ 도우미 ============

-- 내가 속한 크루 (보안 규칙 안에서 씀)
create or replace function public.my_crew() returns uuid
language sql stable security definer set search_path = public as $$
  select crew_id from members where user_id = auth.uid()
$$;

-- 크루 만들기: 초대 코드(6자리)를 만들어 돌려줌
create or replace function public.create_crew(crew_name text, nick text, av jsonb default '{}'::jsonb, lv int default 1)
returns crews language plpgsql security definer set search_path = public as $$
declare c crews; new_code text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  loop
    new_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from crews where code = new_code);
  end loop;
  insert into crews (name, code) values (trim(crew_name), new_code) returning * into c;
  insert into members (user_id, crew_id, nickname, avatar, level) values (auth.uid(), c.id, trim(nick), av, lv)
  on conflict (user_id) do update set crew_id = c.id, nickname = excluded.nickname, avatar = excluded.avatar, level = excluded.level, updated_at = now();
  return c;
end $$;

-- 초대 코드로 크루 들어가기
create or replace function public.join_crew(invite text, nick text, av jsonb default '{}'::jsonb, lv int default 1)
returns crews language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into c from crews where code = upper(trim(invite));
  if c.id is null then raise exception '초대 코드를 찾을 수 없어요'; end if;
  if (select count(*) from members where crew_id = c.id) >= 30 then raise exception '크루 인원이 가득 찼어요'; end if;
  insert into members (user_id, crew_id, nickname, avatar, level) values (auth.uid(), c.id, trim(nick), av, lv)
  on conflict (user_id) do update set crew_id = c.id, nickname = excluded.nickname, avatar = excluded.avatar, level = excluded.level, updated_at = now();
  return c;
end $$;

-- 선물 보내기: 같은 크루끼리만, 물약은 같은 친구에게 하루 1개, 응원은 하루 10번
create or replace function public.send_gift(target uuid, gift_kind text, gift_amount int default 0, msg text default null)
returns gifts language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); crew uuid := my_crew(); g gifts;
begin
  if me is null or crew is null then raise exception '크루에 먼저 들어가야 해요'; end if;
  if target = me then raise exception '나에게는 보낼 수 없어요'; end if;
  if not exists (select 1 from members where user_id = target and crew_id = crew) then raise exception '같은 크루 친구에게만 보낼 수 있어요'; end if;
  if gift_kind = 'coin' and exists (
    select 1 from gifts where from_id = me and to_id = target and kind = 'coin' and created_at > now() - interval '20 hours'
  ) then raise exception '코인은 같은 친구에게 하루 1번만 보낼 수 있어요'; end if;
  if gift_kind = 'potion' and exists (
    select 1 from gifts where from_id = me and to_id = target and kind = 'potion' and created_at > now() - interval '20 hours'
  ) then raise exception '회복약은 같은 친구에게 하루 1개만 보낼 수 있어요'; end if;
  if gift_kind = 'cheer' and (
    select count(*) from gifts where from_id = me and kind = 'cheer' and created_at > now() - interval '1 day'
  ) >= 10 then raise exception '응원은 하루 10번까지예요'; end if;
  insert into gifts (crew_id, from_id, to_id, kind, amount, message)
  values (crew, me, target, gift_kind, case when gift_kind = 'coin' then 20 when gift_kind = 'potion' then 20 else 5 end, nullif(trim(msg), ''))
  returning * into g;
  return g;
end $$;

-- 받은 선물 한꺼번에 받기 (두 번 받는 일 없도록 한 번에 처리)
create or replace function public.claim_gifts()
returns setof gifts language sql security definer set search_path = public as $$
  update gifts set claimed_at = now()
  where to_id = auth.uid() and claimed_at is null
  returning *
$$;

-- ============ 보안 규칙 (같은 크루끼리만 보임) ============

alter table public.crews enable row level security;
alter table public.members enable row level security;
alter table public.daily_stats enable row level security;
alter table public.gifts enable row level security;

drop policy if exists crews_read on public.crews;
create policy crews_read on public.crews for select to authenticated using (id = public.my_crew());

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (crew_id = public.my_crew() or user_id = auth.uid());
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and crew_id is not distinct from public.my_crew());

drop policy if exists stats_read on public.daily_stats;
create policy stats_read on public.daily_stats for select to authenticated using (crew_id = public.my_crew());
drop policy if exists stats_insert_self on public.daily_stats;
create policy stats_insert_self on public.daily_stats for insert to authenticated
  with check (user_id = auth.uid() and crew_id = public.my_crew());
drop policy if exists stats_update_self on public.daily_stats;
create policy stats_update_self on public.daily_stats for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and crew_id = public.my_crew());

drop policy if exists gifts_read on public.gifts;
create policy gifts_read on public.gifts for select to authenticated using (crew_id = public.my_crew());
-- 선물 추가·수정은 위 함수(send_gift, claim_gifts)로만 가능

-- 크루를 나가기 (기록은 남고 크루에서만 빠짐)
create or replace function public.leave_crew() returns void
language sql security definer set search_path = public as $$
  update members set crew_id = null, updated_at = now() where user_id = auth.uid()
$$;

grant execute on function public.create_crew, public.join_crew, public.send_gift, public.claim_gifts, public.leave_crew, public.my_crew to authenticated;
revoke execute on function public.create_crew, public.join_crew, public.send_gift, public.claim_gifts, public.leave_crew, public.my_crew from anon, public;

-- 표 읽기/쓰기 권한 (보안 규칙(RLS)이 그 안에서 다시 걸러줘요)
grant usage on schema public to authenticated;
grant select on public.crews, public.members, public.daily_stats, public.gifts to authenticated;
grant update on public.members to authenticated;
grant insert, update on public.daily_stats to authenticated;
