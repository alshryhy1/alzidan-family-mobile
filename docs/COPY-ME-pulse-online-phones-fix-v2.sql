-- COPY-ME: Preset id: maint.pulse_online_phones_fix_v2
-- ضبط بدون رفع تطبيق:
-- 1) ربط أقوى لجوال العضو عند وصول p_phone مع النبض
-- 2) إظهار جوالات الأجهزة الموثوقة النشطة خلال نافذة «الآن» (٣ دقائق)
--    حتى لو النسخة الحالية ما ترسل الرقم مع pulse_heartbeat
-- Safe to re-run.

create or replace function public.pulse_presence_attach_phone_v1(p_phone text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_phone text;
  v_digits text;
begin
  if p_phone is null or btrim(p_phone) = '' then
    return null;
  end if;

  -- أولاً: دالة التسجيل الرسمية إن وُجدت.
  if to_regprocedure('public.member_phone_registered_v1(text)') is not null then
    v_phone := public.member_phone_registered_v1(p_phone);
    if nullif(btrim(coalesce(v_phone, '')), '') is not null then
      return btrim(v_phone);
    end if;
  end if;

  -- احتياط: مطابقة آخر ٩ أرقام مع member_profiles / المناديب.
  v_digits := nullif(right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 9), '');
  if v_digits is null or char_length(v_digits) < 9 then
    return null;
  end if;

  if to_regclass('public.member_profiles') is not null then
    select mp.phone
      into v_phone
    from public.member_profiles mp
    where right(regexp_replace(coalesce(mp.phone, ''), '[^0-9]', '', 'g'), 9) = v_digits
      and coalesce(nullif(btrim(coalesce(mp.status, '')), ''), 'active') is distinct from 'pending_family'
    order by mp.updated_at desc nulls last, mp.id desc
    limit 1;
    if v_phone is not null then
      return v_phone;
    end if;
  end if;

  if to_regclass('public.delegates_v2') is not null then
    select d.phone
      into v_phone
    from public.delegates_v2 d
    where coalesce(d.is_enabled, true) = true
      and right(regexp_replace(coalesce(d.phone, ''), '[^0-9]', '', 'g'), 9) = v_digits
    limit 1;
    if v_phone is not null then
      return v_phone;
    end if;
  end if;

  return null;
end;
$fn$;

revoke all on function public.pulse_presence_attach_phone_v1(text) from public;
grant execute on function public.pulse_presence_attach_phone_v1(text) to anon, authenticated;

create or replace function public.pulse_online_phones_rows_v1()
returns table (
  phone text,
  display_name text,
  branch_key text,
  last_seen_at timestamptz,
  sessions int
)
language sql
stable
security definer
set search_path = public
as $fn$
  with pulse_live as (
    select
      nullif(btrim(p.phone), '') as phone,
      max(p.last_seen_at) as last_seen_at,
      count(*)::int as sessions
    from public.pulse_presence p
    where p.last_seen_at >= now() - public.pulse_online_window_v1()
      and nullif(btrim(p.phone), '') is not null
    group by 1
  ),
  device_live as (
    select
      coalesce(
        (
          select nullif(btrim(mp.phone), '')
          from public.member_profiles mp
          where right(regexp_replace(coalesce(mp.phone, ''), '[^0-9]', '', 'g'), 9)
              = right(regexp_replace(coalesce(d.phone_key, ''), '[^0-9]', '', 'g'), 9)
          order by mp.updated_at desc nulls last, mp.id desc
          limit 1
        ),
        nullif(btrim(d.phone_key), '')
      ) as phone,
      max(d.last_seen_at) as last_seen_at,
      count(*)::int as sessions
    from public.member_trusted_devices d
    where d.status = 'active'
      and d.last_seen_at is not null
      and d.last_seen_at >= now() - public.pulse_online_window_v1()
      and nullif(btrim(d.phone_key), '') is not null
    group by 1
  ),
  live as (
    select phone, max(last_seen_at) as last_seen_at, sum(sessions)::int as sessions
    from (
      select * from pulse_live
      union all
      select * from device_live
    ) u
    where nullif(btrim(phone), '') is not null
    group by phone
  )
  select
    l.phone,
    coalesce(
      nullif(btrim(mp.display_name), ''),
      nullif(btrim(to_jsonb(c)->>'child_name'), ''),
      nullif(btrim(to_jsonb(c)->>'name'), ''),
      '—'
    ) as display_name,
    coalesce(
      nullif(btrim(mp.branch_key), ''),
      nullif(btrim(to_jsonb(c)->>'branch_key'), ''),
      ''
    ) as branch_key,
    l.last_seen_at,
    l.sessions
  from live l
  left join lateral (
    select
      nullif(btrim(to_jsonb(m)->>'display_name'), '') as display_name,
      nullif(btrim(to_jsonb(m)->>'branch_key'), '') as branch_key,
      nullif(to_jsonb(m)->>'tree_child_id', '')::bigint as tree_child_id
    from public.member_profiles m
    where right(regexp_replace(coalesce(m.phone, ''), '[^0-9]', '', 'g'), 9)
        = right(regexp_replace(coalesce(l.phone, ''), '[^0-9]', '', 'g'), 9)
    order by coalesce((to_jsonb(m)->>'updated_at')::timestamptz, 'epoch'::timestamptz) desc
    limit 1
  ) mp on true
  left join public.tree_children c on c.id = mp.tree_child_id
  order by l.last_seen_at desc;
$fn$;

revoke all on function public.pulse_online_phones_rows_v1() from public;

-- حدّث last_seen للجهاز النشط عند أي نبض حضور حتى تظهر الأرقام بدون رفع تطبيق.
-- لا يغيّر عدّاد المتواجدين للعامة.
create or replace function public.pulse_heartbeat_v1(
  p_session_id text,
  p_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_session text;
  v_phone text;
  v_digits text;
  v_online int;
begin
  v_session := nullif(btrim(coalesce(p_session_id, '')), '');
  if v_session is null or char_length(v_session) < 8 then
    return jsonb_build_object('ok', false, 'error', 'bad_session', 'online', 0);
  end if;
  if char_length(v_session) > 80 then
    v_session := left(v_session, 80);
  end if;

  v_phone := public.pulse_presence_attach_phone_v1(p_phone);

  insert into public.pulse_presence (session_id, phone, last_seen_at)
  values (v_session, v_phone, now())
  on conflict (session_id) do update
    set last_seen_at = excluded.last_seen_at,
        phone = coalesce(excluded.phone, public.pulse_presence.phone);

  -- إن وصل رقم مسجّل مع النبض: حدّث جهازه الموثوق ليظهر في أرقام الآن.
  if v_phone is not null and to_regclass('public.member_trusted_devices') is not null then
    v_digits := nullif(right(regexp_replace(coalesce(v_phone, ''), '[^0-9]', '', 'g'), 9), '');
    if v_digits is not null then
      update public.member_trusted_devices d
         set last_seen_at = now()
       where d.status = 'active'
         and right(regexp_replace(coalesce(d.phone_key, ''), '[^0-9]', '', 'g'), 9) = v_digits;
    end if;
  end if;

  delete from public.pulse_presence
  where last_seen_at < now() - interval '2 days';

  select count(*)::int into v_online
  from public.pulse_presence
  where last_seen_at >= now() - public.pulse_online_window_v1();

  return jsonb_build_object('ok', true, 'online', coalesce(v_online, 0));
end;
$fn$;

revoke all on function public.pulse_heartbeat_v1(text, text) from public;
grant execute on function public.pulse_heartbeat_v1(text, text) to anon, authenticated;

notify pgrst, 'reload schema';

-- تحقق سريع بعد التشغيل:
select
  (select count(*) from public.pulse_presence where last_seen_at >= now() - interval '3 minutes') as pulse_live,
  (select count(*) from public.member_trusted_devices where status = 'active' and last_seen_at >= now() - interval '3 minutes') as device_live,
  (select count(*) from public.pulse_online_phones_rows_v1()) as phones_rows;
