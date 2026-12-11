-- COPY-ME: بعد ما يصير 2.0.6 متاحاً في App Store (Approved / Ready for Sale)
-- يظهر داخل التطبيق للناس على نسخ أقدم: «يوجد تحديث جديد» مع زر المتجر.
-- لا تشغّله قبل نشر 2.0.6 على المتجر — البوابة تنتظر توفر النسخة في الستور.
-- Safe to re-run.

insert into public.site_settings (key, value)
values
  ('app_ios_min_version', '2.0.6'),
  ('app_ios_min_build', '88'),
  ('app_store_url', 'https://apps.apple.com/sa/app/id6797335229')
on conflict (key) do update
  set value = excluded.value;

select key, value
from public.site_settings
where key in ('app_ios_min_version', 'app_ios_min_build', 'app_store_url')
order by key;
