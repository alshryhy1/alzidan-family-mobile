-- Open this file, Select All, paste in Supabase SQL Editor.
-- Run only after the App Store shows 2.0.8. Before that the gate stays open.

insert into public.site_settings (key, value)
values
  ('app_ios_min_version', '2.0.8'),
  ('app_ios_min_build', '8'),
  ('app_store_url', 'https://apps.apple.com/sa/app/id6797335229')
on conflict (key) do update
set value = excluded.value;

select key, value
from public.site_settings
where key in ('app_ios_min_version', 'app_ios_min_build', 'app_store_url')
order by key;
