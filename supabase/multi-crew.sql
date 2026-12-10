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
