-- شغّل هذا في Supabase SQL Editor بعد اعتماد 2.0.7 ونزولها في المتجر.
-- التطبيق الحالي يقرأ app_ios_min_version ويعرض «يوجد تحديث جديد»
-- فقط عندما تكون النسخة موجودة فعلاً في المتجر (حتى لا يعلق المستخدمون قبل الاعتماد).
-- قبل نزول 2.0.7 في المتجر تبقى البوابة مفتوحة حتى لو ضُبطت القيمة الآن.

insert into public.site_settings (key, value)
values
  ('app_ios_min_version', '2.0.7'),
  ('app_ios_min_build', '6'),
  ('app_store_url', 'https://apps.apple.com/sa/app/id6797335229')
on conflict (key) do update
set value = excluded.value;

select key, value
from public.site_settings
where key in ('app_ios_min_version', 'app_ios_min_build', 'app_store_url')
order by key;
