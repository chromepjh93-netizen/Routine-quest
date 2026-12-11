-- 브라우저(기기) 옮기기: 백업을 불러온 새 브라우저가 예전 브라우저의 크루 자리를 그대로 이어받음
-- 예전 브라우저마다 비밀 열쇠를 만들어 두고(해시만 서버에 저장), 백업 파일에 그 열쇠가 같이 들어감.
-- 새 브라우저가 열쇠를 보여주면 크루·하루 기록·선물·보스 보상을 새 계정으로 옮기고 예전 계정은 지움.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.transfer_keys (
  user_id uuid primary key references auth.users on delete cascade,
  key_hash text,
  moved_to uuid,
  moved_at timestamptz
);
alter table public.transfer_keys enable row level security;
-- 읽기·쓰기 규칙이 없으므로 아래 함수로만 다룰 수 있음

-- 내 열쇠 등록 (해시만)
create or replace function public.set_transfer_key(key_hash text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or char_length(key_hash) <> 64 then raise exception 'bad key'; end if;
  insert into transfer_keys (user_id, key_hash) values (auth.uid(), key_hash)
  on conflict (user_id) do update set key_hash = excluded.key_hash
  where transfer_keys.moved_to is null;
end $$;

-- 이 계정이 다른 브라우저로 옮겨졌는지
create or replace function public.transfer_moved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from transfer_keys where user_id = auth.uid() and moved_to is not null)
$$;

-- 예전 계정(old_id)의 크루 자리를 지금 계정으로 옮김
create or replace function public.adopt_account(old_id uuid, secret text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
declare
  me uuid := auth.uid();
begin
  if me is null or old_id is null or old_id = me then return false; end if;
  if not exists (
    select 1 from transfer_keys
    where user_id = old_id and moved_to is null and key_hash = encode(digest(secret, 'sha256'), 'hex')
  ) then
    raise exception 'bad transfer key';
  end if;

  -- 프로필: 새 계정에 없으면 예전 것을 복사
  insert into members (user_id, nickname, avatar, level, updated_at)
  select me, nickname, avatar, level, now() from members where user_id = old_id
  on conflict (user_id) do nothing;

  -- 크루 자리 (새 계정이 이미 같은 크루에 있으면 하나로 합침)
  insert into crew_members (crew_id, user_id, joined_at)
  select crew_id, me, joined_at from crew_members where user_id = old_id
  on conflict (crew_id, user_id) do update set joined_at = least(crew_members.joined_at, excluded.joined_at);
  delete from crew_members where user_id = old_id;

  -- 하루 기록 (같은 날이 둘 다 있으면 큰 값으로)
  insert into daily_stats (user_id, crew_id, day, done, goal, achieved, streak, xp, focus_min, woke, updated_at)
  select me, crew_id, day, done, goal, achieved, streak, xp, focus_min, woke, updated_at from daily_stats where user_id = old_id
  on conflict (user_id, day) do update set
    done = greatest(daily_stats.done, excluded.done),
    achieved = daily_stats.achieved or excluded.achieved,
    streak = greatest(daily_stats.streak, excluded.streak),
    xp = greatest(daily_stats.xp, excluded.xp),
    focus_min = greatest(daily_stats.focus_min, excluded.focus_min),
    woke = daily_stats.woke or excluded.woke,
    updated_at = now();
  delete from daily_stats where user_id = old_id;

  -- 선물·보스 보상·만든 크루
  update gifts set from_id = me where from_id = old_id;
  update gifts set to_id = me where to_id = old_id;
  insert into boss_claims (crew_id, user_id, boss_key, result, gold, xp, mvp, skin, claimed_at)
  select crew_id, me, boss_key, result, gold, xp, mvp, skin, claimed_at from boss_claims where user_id = old_id
  on conflict do nothing;
  delete from boss_claims where user_id = old_id;
  update crews set created_by = me where created_by = old_id;

  -- 예전 계정 정리 + 옮겨졌다고 표시
  delete from members where user_id = old_id;
  update transfer_keys set moved_to = me, moved_at = now(), key_hash = null where user_id = old_id;
  return true;
end $$;

revoke all on function public.set_transfer_key, public.transfer_moved, public.adopt_account from public, anon;
grant execute on function public.set_transfer_key, public.transfer_moved, public.adopt_account to authenticated;
