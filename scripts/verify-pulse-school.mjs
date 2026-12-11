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

const hailNextDay = resolveSchoolPulse(atRiyadh('2026-12-12'), 'حائل');
assert(hailNextDay?.days === 27, 'اليوم التالي ينقص يومًا من العدّ: ' + hailNextDay?.days);
assert(hailNextDay?.phase === 'school', '١٢ ديسمبر ما زالت دراسة');

const midyearStart = resolveSchoolPulse(atRiyadh('2027-01-08'), 'حائل');
assert(midyearStart?.phase === 'break', '٨ يناير بداية إجازة منتصف العام');
assert(midyearStart?.kicker === 'إجازة سعيدة', 'عنوان الإجازة: إجازة سعيدة');
assert(midyearStart?.caption === 'متبقي على بداية الدوام', 'تحت العنوان عدّاد لبداية الدوام');
assert(midyearStart?.days === 9, 'من ٨ يناير إلى الدوام ١٧ يناير = ٩ أيام: ' + midyearStart?.days);

const midyearLast = resolveSchoolPulse(atRiyadh('2027-01-16'), 'حائل');
assert(midyearLast?.phase === 'break' && midyearLast?.days === 1, '١٦ يناير متبقي يوم على الدوام');
assert(midyearLast?.kicker === 'إجازة سعيدة', 'آخر يوم إجازة ما زال إجازة سعيدة');
assert(midyearLast?.daysLabel === 'يوم', 'يوم واحد حتى بداية الدوام');

const backToSchool = resolveSchoolPulse(atRiyadh('2027-01-17'), 'حائل');
assert(backToSchool?.phase === 'school', '١٧ يناير عودة الدراسة');
assert(backToSchool?.kicker.includes('يوم التأسيس'), 'بعد المنتصف: إجازة يوم التأسيس');

const autumn = resolveSchoolPulse(atRiyadh('2026-11-22'), 'حائل');
assert(autumn?.phase === 'break' && autumn?.label === 'إجازة الخريف', '٢٢ نوفمبر داخل إجازة الخريف');
assert(autumn?.kicker === 'إجازة سعيدة', 'الخريف أيضاً إجازة سعيدة');
assert(autumn?.caption === 'متبقي على بداية الدوام', 'عدّاد الخريف لبداية الدوام');

const jeddahStart = resolveSchoolPulse(atRiyadh('2026-08-24'), 'جدة');
assert(jeddahStart?.phase === 'break', '٢٤ أغسطس جدة ما زالت إجازة — الدراسة تبدأ ٣٠');
const hailStart = resolveSchoolPulse(atRiyadh('2026-08-24'), 'حائل');
assert(hailStart?.phase === 'school', '٢٤ أغسطس حائل دراسة بدأت ٢٣');

const summer = resolveSchoolPulse(atRiyadh('2027-07-10'), 'حائل');
assert(summer?.phase === 'break' && summer?.label === 'الإجازة الصيفية', 'يوليو = الإجازة الصيفية');
assert(summer?.kicker === 'إجازة سعيدة', 'الصيفية: إجازة سعيدة');
assert(summer?.caption === 'متبقي على بداية الدوام', 'الصيفية: عدّاد لبداية الدوام');
assert(summer?.days > 0, 'عدّ تنازلي حتى بداية العام التالي');

const lastSummerDay = resolveSchoolPulse(atRiyadh('2027-08-21'), 'حائل');
assert(lastSummerDay?.phase === 'break', '٢١ أغسطس ٢٠٢٧ ما زالت صيفية');
const year1449 = resolveSchoolPulse(atRiyadh('2027-08-22'), 'حائل');
assert(year1449?.phase === 'school', '٢٢ أغسطس ٢٠٢٧ بداية عام ١٤٤٩');
assert(year1449?.kicker.includes('الوطني'), 'أول محطة ١٤٤٩ اليوم الوطني: ' + year1449?.kicker);

const year1450 = resolveSchoolPulse(atRiyadh('2028-08-20'), 'حائل');
assert(year1450?.phase === 'school', '٢٠ أغسطس ٢٠٢٨ بداية عام ١٤٥٠');
assert(year1450?.kicker.includes('الوطني'), 'أول محطة ١٤٥٠ اليوم الوطني');

const summer1450 = resolveSchoolPulse(atRiyadh('2029-06-28'), 'حائل');
assert(summer1450?.phase === 'break', '٢٨ يونيو ٢٠٢٩ صيفية معلنة');
const year1451 = resolveSchoolPulse(atRiyadh('2029-08-26'), 'حائل');
assert(year1451?.phase === 'school', '٢٦ أغسطس ٢٠٢٩ بداية ١٤٥١ المعلنة من الوزارة');

const later = resolveSchoolPulse(atRiyadh('2031-09-10'), 'حائل');
assert(Boolean(later), 'بعد آخر جدول معلن المربع لا ينطفئ');
assert(later?.phase === 'school' || later?.phase === 'break', 'سنة مرحّلة هجريًا ما تزال دراسة أو إجازة');

const jeddah1451 = resolveSchoolPulse(atRiyadh('2029-09-02'), 'جدة');
assert(jeddah1451?.phase === 'school', '٢ سبتمبر ٢٠٢٩ جدة بداية ١٤٥١');

assert(
  schoolPulseA11y(hailNow) === 'متبقي على إجازة منتصف العام 28 يوم',
  'وصف الوصولية',
);

const board = readFileSync(join(root, 'src/components/PulseLiveBoard.tsx'), 'utf8');
assert(board.includes('SchoolBreakCard'), 'مربع الدراسة والعطل في لوحة النبض');
assert(board.includes('resolveSchoolPulse'), 'اللوحة تقرأ تقويم الوزارة');
assert(board.includes('schoolPlaque'), 'لوحة مستقلة — ليست مربع الجو');
assert(board.includes('الدراسة والعطل'), 'عنوان ثابت للمربع');
assert(board.includes('snap?.caption'), 'سطر عدّاد بداية الدوام يظهر أثناء الإجازة');
assert(board.includes('riyadhYmd'), 'العدّ يتبع يوم الرياض لا ساعة الجهاز فقط');
assert(board.includes("AppState.addEventListener('change'"), 'التحديث عند رجوع التطبيق من الخلفية');
assert(
  /SchoolBreakCard[\s\S]*<View style=\{styles\.tiles\}>/.test(board),
  'مربع الدراسة فوق صف الجو ورمضان وليس داخله',
);
