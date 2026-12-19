-- الصق في Supabase → SQL Editor ثم Run.
-- يشمل أي زوجة من خارج العائلة إذا كان زوجها موجوداً في شجرة العائلة،
-- وليس زوجة واحدة بعينها. الزواج يجب أن يكون نشطاً.
-- رقم الجوال المحفوظ على الزواج يكفي للدخول وربط الجهاز.
-- طلب التسجيل يقبل اسمها في فرع زوجها.
-- نسخة المتجر الحالية 2.0.7 تدخل بدون رفع تطبيق بعد تشغيل هذا الملف:
-- يُنشأ لها شخص أنثى مخفي عن الزائر، ويُربط ملفها به.
-- آمن لإعادة التشغيل. لا يغيّر دخول الأعضاء أو المناديب الحالي.

create or replace function public.tree_wife_phone_key_v1(p_phone text)
returns text
language sql
immutable
as $$
  select nullif(right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 9), '');
$$;

create or replace function public.tree_active_wife_by_phone_v1(p_phone text)
returns public.tree_spouses
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_key text := public.tree_wife_phone_key_v1(p_phone);
  v_row public.tree_spouses%rowtype;
begin
  if v_key is null or char_length(v_key) < 9 then
    return null;
  end if;
  select s.*
    into v_row
  from public.tree_spouses s
  join public.tree_children h on h.id = s.husband_id
  where public.tree_wife_phone_key_v1(s.wife_phone) = v_key
    and s.wife_is_family_member is distinct from true
  order by s.updated_at desc nulls last, s.id desc
  limit 1;
  if not found then
    return null;
  end if;
  return v_row;
end;
$fn$;

create or replace function public.tree_wife_ensure_hidden_person_v1(p_spouse_id bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_wife public.tree_spouses%rowtype;
  v_husband public.tree_children%rowtype;
  v_id bigint;
  v_leaf text;
  v_parent text;
  v_path text;
begin
  select * into v_wife from public.tree_spouses where id = p_spouse_id;
  if v_wife.id is null then
    return null;
  end if;
  if coalesce(v_wife.wife_person_id::text, '') <> '' then
    select c.id into v_id
    from public.tree_children c
    where c.person_id = v_wife.wife_person_id
    limit 1;
    if v_id is not null then
      return v_id;
    end if;
  end if;

  select * into v_husband from public.tree_children where id = v_wife.husband_id;
  if v_husband.id is null then
    return null;
  end if;

  v_leaf := nullif(btrim(split_part(btrim(coalesce(v_wife.wife_name, '')), ' ', 1)), '');
  if v_leaf is null then
    return null;
  end if;
  v_parent := nullif(btrim(concat_ws(' ',
    nullif(btrim(substr(btrim(coalesce(v_wife.wife_name, '')), char_length(v_leaf) + 1)), ''),
    nullif(btrim(coalesce(v_wife.wife_family_name, '')), ''),
    'زوجة ' || v_wife.id::text
  )), '');
  v_path := v_parent || '/' || v_leaf;

  insert into public.tree_children (
    branch_key, parent_name, parent, name, child_name, gender
  ) values (
    v_husband.branch_key, v_parent, v_parent, v_path, v_path, 'daughter'
  )
  returning id into v_id;

  update public.tree_spouses
  set wife_lineage = coalesce(nullif(btrim(coalesce(wife_lineage, '')), ''), v_path),
      updated_at = now()
  where id = v_wife.id;

  return v_id;
end;
$fn$;

create or replace function public.member_wife_ensure_profile_v1(p_phone text)
returns public.member_profiles
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_key text := public.tree_wife_phone_key_v1(p_phone);
  v_wife public.tree_spouses%rowtype;
  v_member public.member_profiles%rowtype;
  v_branch text;
  v_name text;
  v_phone text;
  v_child_id bigint;
begin
  v_wife := public.tree_active_wife_by_phone_v1(p_phone);
  if v_wife.id is null then
    return null;
  end if;
  v_child_id := public.tree_wife_ensure_hidden_person_v1(v_wife.id);

  select m.*
    into v_member
  from public.member_profiles m
  where public.tree_wife_phone_key_v1(m.phone) = v_key
  order by m.updated_at desc nulls last, m.id desc
  limit 1;

  select nullif(btrim(coalesce(c.branch_key, '')), '')
    into v_branch
  from public.tree_children c
  where c.id = v_wife.husband_id
  limit 1;

  v_name := nullif(btrim(concat_ws(' ',
    nullif(btrim(coalesce(v_wife.wife_name, '')), ''),
    nullif(btrim(coalesce(v_wife.wife_family_name, '')), '')
  )), '');
  v_phone := coalesce(nullif(btrim(coalesce(p_phone, '')), ''), v_wife.wife_phone);

  if v_member.id is null then
    insert into public.member_profiles (phone, branch_key, display_name, status, person_id, tree_child_id)
    values (v_phone, v_branch, v_name, 'active', v_wife.wife_person_id, v_child_id)
    returning * into v_member;
  else
    update public.member_profiles
    set
      display_name = coalesce(nullif(btrim(coalesce(display_name, '')), ''), v_name),
      branch_key = coalesce(nullif(btrim(coalesce(branch_key, '')), ''), v_branch),
      person_id = coalesce(person_id, v_wife.wife_person_id),
      tree_child_id = coalesce(tree_child_id, v_child_id),
      status = case
        when coalesce(nullif(btrim(coalesce(status, '')), ''), 'active') = 'pending_family' then status
        else 'active'
      end,
      updated_at = now()
    where id = v_member.id
    returning * into v_member;
  end if;

  return v_member;
end;
$fn$;

create or replace function public.member_device_eligible_kind_v1(p_phone text)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_key text := public.member_device_phone_key_v1(p_phone);
  v_member public.member_profiles%rowtype;
  v_has_member boolean := false;
  v_has_delegate boolean := false;
  v_complete boolean := false;
  v_wife public.tree_spouses%rowtype;
begin
  if v_key is null then
    return 'bad_phone';
  end if;

  -- أي زوجة خارج العائلة، زوجها في الشجرة، ورقمها محفوظ على زواج نشط.
  v_wife := public.tree_active_wife_by_phone_v1(p_phone);
  if v_wife.id is not null then
    v_member := public.member_wife_ensure_profile_v1(p_phone);
  end if;

  if to_regclass('public.member_profiles') is not null then
    select m.*
      into v_member
    from public.member_profiles m
    where public.member_device_phone_key_v1(m.phone) = v_key
    order by m.updated_at desc nulls last, m.id desc
    limit 1;
    v_has_member := found;
    if v_has_member
       and coalesce(nullif(btrim(coalesce(v_member.status, '')), ''), 'active') = 'pending_family' then
      return 'pending_family';
    end if;
    v_complete := v_has_member
      and coalesce(nullif(btrim(coalesce(v_member.status, '')), ''), 'active') is distinct from 'pending_family'
      and (
        coalesce(v_member.tree_child_id, 0) > 0
        or v_wife.id is not null
      );
    if v_has_member and not v_complete then
      v_has_member := false;
    end if;
  end if;

  if to_regclass('public.delegates_v2') is not null then
    select true
      into v_has_delegate
    from public.delegates_v2 d
    where coalesce(d.is_enabled, true) = true
      and public.member_device_phone_key_v1(d.phone) = v_key
    limit 1;
    v_has_delegate := coalesce(v_has_delegate, false);
  end if;

  if not v_has_member and not v_has_delegate then
    return 'not_found';
  end if;
  return 'ok';
end;
$fn$;

create or replace function public.member_device_session_json_v1(p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_key text := public.member_device_phone_key_v1(p_phone);
  v_member public.member_profiles%rowtype;
  v_delegate public.delegates_v2%rowtype;
  v_has_member boolean := false;
  v_has_delegate boolean := false;
  v_role text := 'none';
  v_complete boolean := false;
  v_wife public.tree_spouses%rowtype;
begin
  if v_key is null then
    return jsonb_build_object('ok', false, 'error', 'bad_phone');
  end if;
  if public.member_device_eligible_kind_v1(p_phone) is distinct from 'ok' then
    return jsonb_build_object('ok', false, 'error', public.member_device_eligible_kind_v1(p_phone));
  end if;

  v_wife := public.tree_active_wife_by_phone_v1(p_phone);

  if to_regclass('public.member_profiles') is not null then
    select m.*
      into v_member
    from public.member_profiles m
    where public.member_device_phone_key_v1(m.phone) = v_key
    order by m.updated_at desc nulls last, m.id desc
    limit 1;
    v_has_member := found;
    v_complete := v_has_member
      and coalesce(nullif(btrim(coalesce(v_member.status, '')), ''), 'active') is distinct from 'pending_family'
      and (
        coalesce(v_member.tree_child_id, 0) > 0
        or v_wife.id is not null
      );
    if v_has_member and not v_complete then
      v_has_member := false;
    end if;
  end if;

  if to_regclass('public.delegates_v2') is not null then
    select d.*
      into v_delegate
    from public.delegates_v2 d
    where coalesce(d.is_enabled, true) = true
      and public.member_device_phone_key_v1(d.phone) = v_key
    order by d.updated_at desc nulls last, d.created_at desc nulls last
    limit 1;
    v_has_delegate := found;
  end if;

  if not v_has_member and not v_has_delegate then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;

  if v_has_member and v_has_delegate then
    v_role := 'both';
  elsif v_has_delegate then
    v_role := 'delegate';
  else
    v_role := 'member';
  end if;

  return jsonb_build_object(
    'ok', true,
    'role', v_role,
    'phone', coalesce(v_member.phone, v_delegate.phone, v_key),
    'member_id', case when v_has_member then v_member.id else null end,
    'tree_child_id', case when v_has_member then v_member.tree_child_id else null end,
    'person_id', case when v_has_member then v_member.person_id else null end,
    'branch_key', coalesce(
      nullif(btrim(coalesce(case when v_has_member then v_member.branch_key else null end, '')), ''),
      nullif(btrim(coalesce(case when v_has_delegate then v_delegate.branch_key else null end, '')), '')
    ),
    'display_name', coalesce(
      nullif(btrim(coalesce(case when v_has_member then v_member.display_name else null end, '')), ''),
      nullif(btrim(coalesce(case when v_has_delegate then v_delegate.name else null end, '')), ''),
      'مندوب الفرع'
    ),
    'delegate_id', case when v_has_delegate then v_delegate.id else null end,
    'is_delegate', v_has_delegate,
    'is_member', v_has_member
  );
end;
$fn$;

create or replace function public.member_phone_register_name_in_tree_v1(p_branch text, p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_branch text := nullif(btrim(coalesce(p_branch, '')), '');
  v_tokens text[];
  v_wife_hay text;
begin
  if v_branch is null then
    return false;
  end if;
  select coalesce(array(
    select t from (
      select public.member_phone_fold_ar_v1(x) as t
      from unnest(regexp_split_to_array(btrim(coalesce(p_name, '')), '\s+')) as x
    ) s
    where t is not null and t not in ('بن', 'ابن')
    limit 3
  ), '{}'::text[]) into v_tokens;
  if coalesce(array_length(v_tokens, 1), 0) < 3 then
    return false;
  end if;

  if exists (
    select 1
    from (
      select
        public.member_phone_fold_ar_v1(
          replace(
            case
              when position('/' in coalesce(c.child_name, c.name, '')) > 0
                then coalesce(c.child_name, c.name, '')
              else btrim(coalesce(c.parent_name, '') || '/' || coalesce(c.child_name, c.name, ''), '/')
            end,
            '/',
            ' '
          )
        ) as hay,
        public.member_phone_fold_ar_v1(
          nullif(btrim(regexp_replace(
            btrim(coalesce(c.child_name, c.name, '')),
            '^.*/',
            ''
          )), '')
        ) as leaf
      from public.tree_children c
      where btrim(coalesce(c.branch_key, '')) = v_branch
    ) s
    where s.leaf = v_tokens[1]
      and position(v_tokens[1] in coalesce(s.hay, '')) > 0
      and position(v_tokens[2] in coalesce(s.hay, '')) > 0
      and position(v_tokens[3] in coalesce(s.hay, '')) > 0
  ) then
    return true;
  end if;

  -- أي زوجة من خارج العائلة، زوجها في هذا الفرع، حتى لو لم تكن عقدة في الشجرة.
  return exists (
    select 1
    from public.tree_spouses s
    join public.tree_children h on h.id = s.husband_id
    where btrim(coalesce(h.branch_key, '')) = v_branch
      and lower(btrim(coalesce(s.status, 'active'))) in ('', 'active')
      and s.wife_is_family_member is distinct from true
      and public.member_phone_fold_ar_v1(
            concat_ws(' ',
              nullif(btrim(coalesce(s.wife_name, '')), ''),
              nullif(btrim(coalesce(s.wife_lineage, '')), ''),
              nullif(btrim(coalesce(s.wife_family_name, '')), '')
            )
          ) is not null
      and position(
            v_tokens[1] in public.member_phone_fold_ar_v1(
              concat_ws(' ', s.wife_name, s.wife_lineage, s.wife_family_name)
            )
          ) > 0
      and position(
            v_tokens[2] in public.member_phone_fold_ar_v1(
              concat_ws(' ', s.wife_name, s.wife_lineage, s.wife_family_name)
            )
          ) > 0
      and position(
            v_tokens[3] in public.member_phone_fold_ar_v1(
              concat_ws(' ', s.wife_name, s.wife_lineage, s.wife_family_name)
            )
          ) > 0
  );
end;
$fn$;

-- جهّز ملف كل زوجة خارجية رقمها محفوظ الآن، إذا كان زوجها في الشجرة.
do $$
declare
  r record;
begin
  for r in
    select distinct s.wife_phone
    from public.tree_spouses s
    join public.tree_children h on h.id = s.husband_id
    where nullif(btrim(coalesce(s.wife_phone, '')), '') is not null
      and lower(btrim(coalesce(s.status, 'active'))) in ('', 'active')
      and s.wife_is_family_member is distinct from true
  loop
    perform public.member_wife_ensure_profile_v1(r.wife_phone);
  end loop;
end;
$$;

-- صورة الزوجة الخارجية لحسابها فقط، مثل صورة بنت العائلة.
alter table public.tree_spouses add column if not exists wife_photo_url text;

create or replace function public.tree_member_set_photo_v1(p_phone text, p_photo_url text)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_digits text;
  v_child_id bigint;
  v_url text;
  v_wife public.tree_spouses%rowtype;
begin
  v_digits := nullif(right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 9), '');
  if v_digits is null or char_length(v_digits) < 9 then
    return false;
  end if;

  v_url := nullif(btrim(coalesce(p_photo_url, '')), '');
  if v_url is not null then
    if v_url !~* '^https?://' or char_length(v_url) > 2000 then
      raise exception 'photo_url_invalid';
    end if;
  end if;

  select mp.tree_child_id
    into v_child_id
  from public.member_profiles mp
  where coalesce(mp.status, 'active') = 'active'
    and right(regexp_replace(coalesce(mp.phone, ''), '[^0-9]', '', 'g'), 9) = v_digits
    and mp.tree_child_id is not null
  order by mp.updated_at desc nulls last, mp.id desc
  limit 1;

  if v_child_id is not null then
    update public.tree_children c
    set photo_url = v_url
    where c.id = v_child_id;
    return found;
  end if;

  v_wife := public.tree_active_wife_by_phone_v1(p_phone);
  if v_wife.id is null then
    return false;
  end if;
  update public.tree_spouses
  set wife_photo_url = v_url, updated_at = now()
  where id = v_wife.id;
  return found;
end;
$fn$;

-- بعد الدخول: الزوجة الخارجية ترى الشجرة كاملة مثل نساء العائلة. الزائر يبقى على الرجال فقط.
create or replace function public.tree_member_lineage_children_v1(p_phone text)
returns table(
  id bigint,
  branch_key text,
  parent_name text,
  name text,
  child_name text,
  birth_order integer,
  birth_date_g text,
  birth_date_h text,
  birth_year integer,
  death_date_g text,
  death_date_h text,
  city text,
  area text,
  is_deceased boolean,
  deceased boolean,
  gender text,
  photo_url text
)
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_digits text;
  v_id bigint;
  v_gender text;
  v_wife public.tree_spouses%rowtype;
  v_female boolean := false;
begin
  v_digits := nullif(right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 9), '');
  if v_digits is null or char_length(v_digits) < 9 then
    return;
  end if;

  select mp.tree_child_id
    into v_id
  from public.member_profiles mp
  where coalesce(mp.status, 'active') = 'active'
    and right(regexp_replace(coalesce(mp.phone, ''), '[^0-9]', '', 'g'), 9) = v_digits
    and coalesce(mp.tree_child_id, 0) > 0
  order by mp.updated_at desc nulls last, mp.id desc
  limit 1;

  if v_id is not null then
    select c.gender into v_gender
    from public.tree_children c
    where c.id = v_id
    limit 1;
    v_female := lower(btrim(coalesce(v_gender, ''))) in (
      'daughter', 'female', 'f', 'أنثى', 'انثى', 'ابنة', 'بنت'
    );
  else
    v_wife := public.tree_active_wife_by_phone_v1(p_phone);
    v_female := v_wife.id is not null;
  end if;

  if not v_female then
    return;
  end if;

  return query
    select
      c.id,
      c.branch_key,
      coalesce(c.parent_name, to_jsonb(c)->>'parent'),
      coalesce(c.name, c.child_name),
      c.child_name,
      nullif(to_jsonb(c)->>'birth_order', '')::integer,
      nullif(btrim(coalesce(to_jsonb(c)->>'birth_date_g', '')), ''),
      nullif(btrim(coalesce(to_jsonb(c)->>'birth_date_h', '')), ''),
      nullif(to_jsonb(c)->>'birth_year', '')::integer,
      nullif(btrim(coalesce(to_jsonb(c)->>'death_date_g', '')), ''),
      nullif(btrim(coalesce(to_jsonb(c)->>'death_date_h', '')), ''),
      c.city,
      c.area,
      c.is_deceased,
      nullif(to_jsonb(c)->>'deceased', '')::boolean,
      c.gender,
      nullif(btrim(coalesce(to_jsonb(c)->>'photo_url', '')), '')
    from public.tree_children c
    order by c.id
    limit 20000;
end;
$fn$;

grant execute on function public.tree_member_set_photo_v1(text, text) to anon, authenticated;
grant execute on function public.tree_member_lineage_children_v1(text) to anon, authenticated;

revoke all on function public.tree_wife_ensure_hidden_person_v1(bigint) from public;
revoke all on function public.tree_wife_phone_key_v1(text) from public;
revoke all on function public.tree_active_wife_by_phone_v1(text) from public;
revoke all on function public.member_wife_ensure_profile_v1(text) from public;
grant execute on function public.member_device_eligible_kind_v1(text) to anon, authenticated;
grant execute on function public.member_device_session_json_v1(text) to anon, authenticated;
grant execute on function public.member_phone_register_name_in_tree_v1(text, text) to anon, authenticated;

-- مراجعة: كل زوجة خارجية نشطة وزوجها في الشجرة.
select
  s.id,
  s.wife_name,
  s.wife_family_name,
  s.wife_is_family_member,
  (nullif(btrim(coalesce(s.wife_phone, '')), '') is not null) as phone_saved,
  h.branch_key,
  s.status
from public.tree_spouses s
join public.tree_children h on h.id = s.husband_id
where lower(btrim(coalesce(s.status, 'active'))) in ('', 'active')
  and s.wife_is_family_member is distinct from true
order by h.branch_key, s.id;
