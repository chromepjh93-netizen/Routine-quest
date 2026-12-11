-- 크루장: 크루를 만든 사람(crews.created_by). 크루원 내보내기·차단 풀기·크루장 넘기기
-- 크루장이 나가면 가장 오래된 크루원이 자동으로 크루장이 됨

-- 내보낸 사람 목록 (다시 못 들어옴)
create table if not exists public.crew_bans (
  crew_id uuid not null references public.crews on delete cascade,
  user_id uuid not null,
  nickname text,
  banned_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
alter table public.crew_bans enable row level security;
drop policy if exists crew_bans_read on public.crew_bans;
create policy crew_bans_read on public.crew_bans for select to authenticated
  using (exists (select 1 from public.crews c where c.id = crew_id and c.created_by = auth.uid()));
grant select on public.crew_bans to authenticated;

-- 크루장이 이미 나간 크루는 가장 오래된 크루원에게 넘김
update public.crews c set created_by = (
  select m.user_id from public.crew_members m where m.crew_id = c.id order by m.joined_at limit 1
)
where not exists (select 1 from public.crew_members m where m.crew_id = c.id and m.user_id = c.created_by)
  and exists (select 1 from public.crew_members m where m.crew_id = c.id);

-- 내보내진 사람은 초대 코드로 다시 들어올 수 없음
create or replace function public.block_banned() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from crew_bans where crew_id = new.crew_id and user_id = new.user_id) then
    raise exception '크루장이 내보낸 크루라 다시 들어갈 수 없어요';
  end if;
  return new;
end $$;
drop trigger if exists crew_members_block_banned on public.crew_members;
create trigger crew_members_block_banned before insert on public.crew_members
  for each row execute function public.block_banned();

-- 나가기: 크루장이 나가면 가장 오래된 크루원이 크루장
create or replace function public.leave_crew(target_crew uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from crew_members where user_id = auth.uid() and crew_id = target_crew;
  update crews set created_by = (
    select user_id from crew_members where crew_id = target_crew order by joined_at limit 1
  )
  where id = target_crew and created_by = auth.uid()
    and exists (select 1 from crew_members where crew_id = target_crew);
end $$;

-- 내보내기
create or replace function public.kick_member(target_crew uuid, target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from crews where id = target_crew and created_by = auth.uid()) then
    raise exception '크루장만 내보낼 수 있어요';
  end if;
  if target = auth.uid() then raise exception '나 자신은 내보낼 수 없어요'; end if;
  insert into crew_bans (crew_id, user_id, nickname)
  select target_crew, target, (select nickname from members where user_id = target)
  on conflict (crew_id, user_id) do nothing;
  delete from crew_members where crew_id = target_crew and user_id = target;
end $$;

-- 차단 풀기 (다시 초대 코드로 들어올 수 있게)
create or replace function public.unban_member(target_crew uuid, target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from crews where id = target_crew and created_by = auth.uid()) then
    raise exception '크루장만 할 수 있어요';
  end if;
  delete from crew_bans where crew_id = target_crew and user_id = target;
end $$;

-- 크루장 넘기기
create or replace function public.pass_leader(target_crew uuid, target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from crews where id = target_crew and created_by = auth.uid()) then
    raise exception '크루장만 넘길 수 있어요';
  end if;
  if not exists (select 1 from crew_members where crew_id = target_crew and user_id = target) then
    raise exception '크루원에게만 넘길 수 있어요';
  end if;
  update crews set created_by = target where id = target_crew;
end $$;

revoke all on function public.kick_member, public.unban_member, public.pass_leader, public.leave_crew from public, anon;
grant execute on function public.kick_member, public.unban_member, public.pass_leader, public.leave_crew to authenticated;
