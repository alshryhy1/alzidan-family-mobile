/**
 * Dedicated Pulse tile: الدراسة والعطل.
 * Keep in sync with pulseSchoolCalendar.ts + PulseLiveBoard.
 */
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { resolveSchoolPulse, resolveSchoolRegion, schoolPulseA11y } = await import(
  pathToFileURL(join(root, 'src/utils/pulseSchoolCalendar.ts')).href
);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

function atRiyadh(ymd) {
  return new Date(`${ymd}T12:00:00+03:00`);
}

console.log('pulse school / break tile');

assert(resolveSchoolRegion('حائل') === 'kingdom', 'حائل = تقويم بقية المناطق');
assert(resolveSchoolRegion('الرياض') === 'kingdom', 'الرياض = تقويم بقية المناطق');
assert(resolveSchoolRegion('جدة') === 'western', 'جدة = تقويم مكة والمدينة');
assert(resolveSchoolRegion('مكة') === 'western', 'مكة = التقويم الغربي');
assert(resolveSchoolRegion('المدينة') === 'western', 'المدينة = التقويم الغربي');
assert(resolveSchoolRegion('الطائف') === 'western', 'الطائف = التقويم الغربي');
assert(resolveSchoolRegion(null) === 'kingdom', 'بدون مدينة = حائل / بقية المناطق');

const hailNow = resolveSchoolPulse(atRiyadh('2026-12-11'), 'حائل');
assert(hailNow?.phase === 'school', '١١ ديسمبر ٢٠٢٦ دراسة');
assert(hailNow?.label === 'إجازة منتصف العام', 'المحطة القادمة منتصف العام');
assert(hailNow?.kicker === 'متبقي على إجازة منتصف العام', 'عبارة العدّ أثناء الدراسة');
assert(hailNow?.days === 28, 'من ١١ ديسمبر إلى ٨ يناير = ٢٨ يومًا: ' + hailNow?.days);
assert(hailNow?.daysLabel === '28 يوم', 'تسمية الأيام: ' + hailNow?.daysLabel);

const midyearStart = resolveSchoolPulse(atRiyadh('2027-01-08'), 'حائل');
assert(midyearStart?.phase === 'break', '٨ يناير بداية إجازة منتصف العام');
assert(midyearStart?.kicker === 'إجازة منتصف العام', 'عنوان الإجازة');
assert(midyearStart?.days === 8, 'من ٨ إلى ١٦ يناير = ٨ أيام متبقية: ' + midyearStart?.days);

const midyearLast = resolveSchoolPulse(atRiyadh('2027-01-16'), 'حائل');
assert(midyearLast?.phase === 'break' && midyearLast?.days === 0, '١٦ يناير آخر يوم إجازة');
assert(midyearLast?.daysLabel === 'اليوم', 'آخر يوم = اليوم');

const backToSchool = resolveSchoolPulse(atRiyadh('2027-01-17'), 'حائل');
assert(backToSchool?.phase === 'school', '١٧ يناير عودة الدراسة');
assert(backToSchool?.kicker.includes('يوم التأسيس'), 'بعد المنتصف: إجازة يوم التأسيس');

const autumn = resolveSchoolPulse(atRiyadh('2026-11-22'), 'حائل');
assert(autumn?.phase === 'break' && autumn?.label === 'إجازة الخريف', '٢٢ نوفمبر داخل إجازة الخريف');

const jeddahStart = resolveSchoolPulse(atRiyadh('2026-08-24'), 'جدة');
assert(jeddahStart?.phase === 'break', '٢٤ أغسطس جدة ما زالت إجازة — الدراسة تبدأ ٣٠');
const hailStart = resolveSchoolPulse(atRiyadh('2026-08-24'), 'حائل');
assert(hailStart?.phase === 'school', '٢٤ أغسطس حائل دراسة بدأت ٢٣');

const summer = resolveSchoolPulse(atRiyadh('2027-07-10'), 'حائل');
assert(summer?.phase === 'break' && summer?.label === 'الإجازة الصيفية', 'يوليو = الإجازة الصيفية');
assert(summer?.days > 0, 'عدّ تنازلي حتى بداية العام التالي');

assert(
  schoolPulseA11y(hailNow) === 'متبقي على إجازة منتصف العام 28 يوم',
  'وصف الوصولية',
);

const board = readFileSync(join(root, 'src/components/PulseLiveBoard.tsx'), 'utf8');
assert(board.includes('SchoolBreakCard'), 'مربع الدراسة والعطل في لوحة النبض');
assert(board.includes('resolveSchoolPulse'), 'اللوحة تقرأ تقويم الوزارة');
assert(board.includes('schoolPlaque'), 'لوحة مستقلة — ليست مربع الجو');
assert(board.includes('الدراسة والعطل'), 'عنوان ثابت للمربع');
assert(
  /SchoolBreakCard[\s\S]*<View style=\{styles\.tiles\}>/.test(board),
  'مربع الدراسة فوق صف الجو ورمضان وليس داخله',
);
