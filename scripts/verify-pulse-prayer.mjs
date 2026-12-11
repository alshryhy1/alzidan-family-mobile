/**
 * Dedicated Pulse tile: الصلاة الجاية.
 * Keep in sync with pulsePrayer.ts + PulseLiveBoard.
 */
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { remainPrayerPhrase, resolveNextPrayer, pulsePrayerA11y } = await import(
  pathToFileURL(join(root, 'src/utils/pulsePrayer.ts')).href
);
const { prayerSlotsForDay } = await import(
  pathToFileURL(join(root, 'src/services/prayerTimes.ts')).href
);
const { resolveWeatherPlace } = await import(
  pathToFileURL(join(root, 'src/utils/pulseWeatherPlace.ts')).href
);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

console.log('pulse prayer plaque');

assert(remainPrayerPhrase(0) === 'حان الوقت', 'صفر دقائق = حان الوقت');
assert(remainPrayerPhrase(1) === 'دقيقة', 'دقيقة واحدة');
assert(remainPrayerPhrase(2) === 'دقيقتان', 'دقيقتان');
assert(remainPrayerPhrase(5) === '5 دقائق', '٥ دقائق');
assert(remainPrayerPhrase(23) === '23 دقيقة', '٢٣ دقيقة');
assert(remainPrayerPhrase(60) === 'ساعة', 'ساعة كاملة');
assert(remainPrayerPhrase(120) === 'ساعتان', 'ساعتان');
assert(remainPrayerPhrase(83) === 'ساعة و23 دقيقة', 'ساعة ودقائق');

const hail = resolveWeatherPlace('حائل');
assert(hail.lat === 27.5114 && hail.lon === 41.7208, 'حائل = إحداثيات الصلاة الافتراضية');
const jeddah = resolveWeatherPlace('جدة');
assert(jeddah.lat === 21.5433, 'جدة ليست حائل');

const slots = prayerSlotsForDay(2026, 12, 11, { latitude: hail.lat, longitude: hail.lon });
assert(slots.length === 5, 'خمس صلوات في اليوم');
const afterFajr = new Date(slots[0].time.getTime() + 60 * 1000);
const next = resolveNextPrayer(afterFajr, 'حائل');
assert(next?.name === 'الظهر', `بعد الفجر: الظهر (${next?.name})`);
assert(next?.placeLabel === 'حائل', 'المدينة من مربع الجو');
assert(Boolean(next?.clock), 'ساعة الصلاة ظاهرة: ' + next?.clock);

const due = resolveNextPrayer(slots[2].time, 'حائل');
assert(due?.name === 'العصر' && due.remainMinutes === 0, 'لحظة الأذان: حان الوقت');
assert(due?.remainLabel === 'حان الوقت', 'تسمية حان الوقت');
assert(pulsePrayerA11y(due).includes('العصر'), 'وصولية الاسم');

const afterIsha = new Date(slots[4].time.getTime() + 2 * 60 * 1000);
const fajrNext = resolveNextPrayer(afterIsha, 'حائل');
assert(fajrNext?.name === 'الفجر', `بعد العشاء: فجر الغد (${fajrNext?.name})`);

const jeddahNext = resolveNextPrayer(afterFajr, 'جدة');
assert(jeddahNext?.placeLabel === 'جدة', 'إحداثيات جدة لمربع الصلاة');

const board = readFileSync(join(root, 'src/components/PulseLiveBoard.tsx'), 'utf8');
assert(board.includes('PrayerCard'), 'مربع الصلاة في لوحة النبض');
assert(board.includes('resolveNextPrayer'), 'اللوحة تقرأ مواقيت أم القرى');
assert(board.includes('الصلاة'), 'عنوان ثابت للمربع');
assert(
  /SchoolBreakCard[\s\S]*PrayerCard[\s\S]*<View style=\{styles\.tiles\}>/.test(board),
  'مربع الصلاة تحت الدراسة وفوق صف الجو ورمضان — ليس داخل الجو',
);

if (process.exitCode) {
  console.error('verify-pulse-prayer failed');
  process.exit(process.exitCode);
}
console.log('verify-pulse-prayer ok');
