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
