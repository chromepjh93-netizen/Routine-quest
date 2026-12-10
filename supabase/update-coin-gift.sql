-- 코인 선물: 내 골드와 상관없이 같은 친구에게 하루 1번, 20코인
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
