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

-- ============ 이후 변경: 크루 여러 개 (multi-crew.sql 과 같은 내용) ============
-- 크루 여러 개(1인당 최대 3개)로 바꾸기
-- 지금 들어가 있는 크루와 기록은 그대로 옮겨져요. 다시 실행해도 안전해요.

-- 누가 어느 크루에 있는지 (한 사람이 여러 줄 가능)
create table if not exists public.crew_members (
  crew_id uuid not null references public.crews on delete cascade,
  user_id uuid not null references public.members on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
create index if not exists crew_members_user_idx on public.crew_members (user_id);

-- 기존 크루 정보 옮기기
insert into public.crew_members (crew_id, user_id)
select crew_id, user_id from public.members where crew_id is not null
on conflict do nothing;

-- 하루 기록은 이제 사람 기준 (크루마다 따로 올리지 않음)
alter table public.daily_stats alter column crew_id drop not null;

-- ============ 도우미 ============

create or replace function public.my_crews() returns setof uuid
language sql stable security definer set search_path = public as $$
  select crew_id from crew_members where user_id = auth.uid()
$$;

-- 이 사람과 같은 크루에 있는지
create or replace function public.shares_crew(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from crew_members a join crew_members b on a.crew_id = b.crew_id
    where a.user_id = auth.uid() and b.user_id = other
  )
$$;

-- ============ 크루 만들기 / 들어가기 / 나가기 ============

create or replace function public.create_crew(crew_name text, nick text, av jsonb default '{}'::jsonb, lv int default 1)
returns crews language plpgsql security definer set search_path = public as $$
declare c crews; new_code text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if (select count(*) from crew_members where user_id = auth.uid()) >= 3 then raise exception '크루는 최대 3개까지 들어갈 수 있어요'; end if;
  loop
    new_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from crews where code = new_code);
  end loop;
  insert into crews (name, code) values (trim(crew_name), new_code) returning * into c;
  insert into members (user_id, nickname, avatar, level) values (auth.uid(), trim(nick), av, lv)
  on conflict (user_id) do update set nickname = excluded.nickname, avatar = excluded.avatar, level = excluded.level, updated_at = now();
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

create or replace function public.join_crew(invite text, nick text, av jsonb default '{}'::jsonb, lv int default 1)
returns crews language plpgsql security definer set search_path = public as $$
declare c crews;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into c from crews where code = upper(trim(invite));
  if c.id is null then raise exception '초대 코드를 찾을 수 없어요'; end if;
  if exists (select 1 from crew_members where crew_id = c.id and user_id = auth.uid()) then raise exception '이미 들어가 있는 크루예요'; end if;
  if (select count(*) from crew_members where user_id = auth.uid()) >= 3 then raise exception '크루는 최대 3개까지 들어갈 수 있어요'; end if;
  if (select count(*) from crew_members where crew_id = c.id) >= 30 then raise exception '크루 인원이 가득 찼어요'; end if;
  insert into members (user_id, nickname, avatar, level) values (auth.uid(), trim(nick), av, lv)
  on conflict (user_id) do update set nickname = excluded.nickname, avatar = excluded.avatar, level = excluded.level, updated_at = now();
  insert into crew_members (crew_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

drop function if exists public.leave_crew();
create or replace function public.leave_crew(target_crew uuid) returns void
language sql security definer set search_path = public as $$
  delete from crew_members where user_id = auth.uid() and crew_id = target_crew
$$;

-- ============ 선물 ============
-- 같은 크루에 있는 친구에게만. 횟수 제한은 크루가 여러 개여도 친구 기준으로 하루 한 번.

drop function if exists public.send_gift(uuid, text, int, text);
create or replace function public.send_gift(target uuid, gift_kind text, gift_amount int default 0, msg text default null, in_crew uuid default null)
returns gifts language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); crew uuid; g gifts;
begin
  if me is null then raise exception '크루에 먼저 들어가야 해요'; end if;
  if target = me then raise exception '나에게는 보낼 수 없어요'; end if;
  select a.crew_id into crew from crew_members a join crew_members b on a.crew_id = b.crew_id
  where a.user_id = me and b.user_id = target
  order by (a.crew_id = in_crew) desc limit 1;
  if crew is null then raise exception '같은 크루 친구에게만 보낼 수 있어요'; end if;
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

-- ============ 보안 규칙 ============

alter table public.crew_members enable row level security;

drop policy if exists crews_read on public.crews;
create policy crews_read on public.crews for select to authenticated using (id in (select public.my_crews()));

drop policy if exists crew_members_read on public.crew_members;
create policy crew_members_read on public.crew_members for select to authenticated using (crew_id in (select public.my_crews()));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (user_id = auth.uid() or public.shares_crew(user_id));
drop policy if exists members_update_self on public.members;
create policy members_update_self on public.members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists stats_read on public.daily_stats;
create policy stats_read on public.daily_stats for select to authenticated using (user_id = auth.uid() or public.shares_crew(user_id));
drop policy if exists stats_insert_self on public.daily_stats;
create policy stats_insert_self on public.daily_stats for insert to authenticated with check (user_id = auth.uid());
drop policy if exists stats_update_self on public.daily_stats;
create policy stats_update_self on public.daily_stats for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists gifts_read on public.gifts;
create policy gifts_read on public.gifts for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid() or crew_id in (select public.my_crews()));

grant select on public.crew_members to authenticated;
grant execute on function public.create_crew, public.join_crew, public.send_gift, public.claim_gifts, public.leave_crew, public.my_crews, public.shares_crew to authenticated;
revoke execute on function public.create_crew, public.join_crew, public.send_gift, public.claim_gifts, public.leave_crew, public.my_crews, public.shares_crew from anon, public;

-- ============ 이후 변경: 크루 보스 (boss.sql 과 같은 내용) ============
-- 크루 보스 (일일 · 주간) 보상 받기
-- 데미지 = 퀘스트 1개 10 + 기상 20 + 하루 목표 달성 30 + 집중 10분마다 5(하루 최대 60)
-- 앱의 js/boss.js 와 같은 계산이에요. 다시 실행해도 안전해요.

create table if not exists public.boss_claims (
  crew_id uuid not null references public.crews on delete cascade,
  user_id uuid not null references public.members on delete cascade,
  boss_key text not null,          -- 'd:2026-12-09' (일일) / 'w:2026-12-07' (주간, 월요일)
  result text not null,            -- kill(처치) / fail(참여)
  gold int not null,
  xp int not null,
  mvp boolean not null default false,
  skin text,
  claimed_at timestamptz not null default now(),
  primary key (crew_id, user_id, boss_key)
);

alter table public.boss_claims enable row level security;
drop policy if exists boss_claims_read on public.boss_claims;
create policy boss_claims_read on public.boss_claims for select to authenticated using (user_id = auth.uid());
grant select on public.boss_claims to authenticated;

create or replace function public.boss_damage(done int, woke boolean, achieved boolean, focus_min int) returns int
language sql immutable as $$
  select done * 10 + case when woke then 20 else 0 end + case when achieved then 30 else 0 end + least(coalesce(focus_min, 0) / 10, 12) * 5
$$;

create or replace function public.claim_boss(target_crew uuid, boss_kind text, period date)
returns boss_claims language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  n int; hp int; total int; mine int; top int; kills int;
  my_today date; over boolean; res text; g int; x int; is_mvp boolean := false; sk text; k text;
  out boss_claims;
begin
  if not exists (select 1 from crew_members where crew_id = target_crew and user_id = me) then raise exception '이 크루 멤버가 아니에요'; end if;
  select count(*) into n from crew_members where crew_id = target_crew;
  select max(day) into my_today from daily_stats where user_id = me;

  if boss_kind = 'daily' then
    k := 'd:' || period;
    hp := n * 70;
    select coalesce(sum(v), 0), coalesce(max(v) filter (where uid = me), 0), coalesce(max(v), 0) into total, mine, top
    from (select s.user_id uid, boss_damage(s.done, s.woke, s.achieved, s.focus_min) v
          from daily_stats s join crew_members m on m.user_id = s.user_id and m.crew_id = target_crew
          where s.day = period) d;
    over := my_today > period;
  elsif boss_kind = 'weekly' then
    period := date_trunc('week', period)::date;
    k := 'w:' || period;
    hp := n * 420;
    with per as (
      select s.user_id uid, s.day, boss_damage(s.done, s.woke, s.achieved, s.focus_min) v
      from daily_stats s join crew_members m on m.user_id = s.user_id and m.crew_id = target_crew
      where s.day >= period and s.day < period + 7
    ), byuser as (select uid, sum(v)::int v from per group by uid)
    select coalesce((select sum(v) from byuser), 0),
           coalesce((select v from byuser where uid = me), 0),
           coalesce((select max(v) from byuser), 0),
           (select count(*) from (select day from per group by day having sum(v) >= n * 70) z)
    into total, mine, top, kills;
    total := total + kills * 50;
    over := my_today >= period + 7;
  else
    raise exception '알 수 없는 보스예요';
  end if;

  if mine <= 0 then raise exception '이 보스에게 데미지를 주지 않았어요'; end if;
  if total >= hp then res := 'kill';
  elsif over then res := 'fail';
  else raise exception '아직 싸우는 중이에요';
  end if;

  if boss_kind = 'daily' then
    g := case when res = 'kill' then 45 else 15 end; x := case when res = 'kill' then 25 else 8 end;
    if res = 'kill' and mine >= top then is_mvp := true; g := g + 30; end if;
  else
    g := case when res = 'kill' then 225 else 75 end; x := case when res = 'kill' then 90 else 30 end;
    if res = 'kill' and mine >= top then is_mvp := true; g := g + 75; end if;
    -- 4주 연속 처치하면 한정 스킨
    if res = 'kill' and (select count(*) from boss_claims
        where crew_id = target_crew and user_id = me and result = 'kill'
          and boss_key in ('w:' || (period - 7), 'w:' || (period - 14), 'w:' || (period - 21))) = 3 then
      sk := 'outfit_dragon';
    end if;
  end if;

  insert into boss_claims (crew_id, user_id, boss_key, result, gold, xp, mvp, skin)
  values (target_crew, me, k, res, g, x, is_mvp, sk)
  on conflict do nothing
  returning * into out;
  if out.crew_id is null then raise exception '이미 받은 보상이에요'; end if;
  return out;
end $$;

grant execute on function public.claim_boss, public.boss_damage to authenticated;
revoke execute on function public.claim_boss from anon, public;
