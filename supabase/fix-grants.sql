-- 표 읽기/쓰기 권한 (보안 규칙(RLS)이 그 안에서 다시 걸러줘요)
grant usage on schema public to authenticated;
grant select on public.crews, public.members, public.daily_stats, public.gifts to authenticated;
grant update on public.members to authenticated;
grant insert, update on public.daily_stats to authenticated;
