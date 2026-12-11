/**
 * Today's attendance digest on Pulse / Home — RSVP gatherings only.
 */
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const {
  formatRsvpYesNames,
  isTodayRsvpOccasion,
  listTodayRsvpOccasions,
  rsvpYesCountLabel,
  visibleRsvpName,
} = await import(pathToFileURL(join(root, 'src/utils/pulseTodayRsvp.ts')).href);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

console.log('pulse today rsvp digest');

assert(rsvpYesCountLabel(0) === 'ما سجّل أحد بعد', 'صفر حاضر');
assert(rsvpYesCountLabel(1) === 'حاضر واحد', 'حاضر واحد');
assert(rsvpYesCountLabel(2) === 'حاضران', 'حاضران');
assert(rsvpYesCountLabel(3) === '3 حاضرون', 'ثلاثة حاضرون');
assert(visibleRsvpName('أحمد خالد') === 'أحمد', 'الاسم الأول فقط');
assert(visibleRsvpName('بنت محمد') === '', 'لا يظهر اسم بنت على الشريط');
assert(visibleRsvpName('زوجة فهد') === '', 'لا يظهر اسم زوجة');
assert(formatRsvpYesNames(['أحمد خالد', 'سعد', 'بنت محمد']) === 'أحمد · سعد', 'إخفاء البنات من قائمة الحاضرين');

const now = new Date('2026-12-11T12:00:00+03:00');
const gatheringToday = {
  id: '11',
  category: 'happy',
  categoryLabel: 'وليمة',
  title: 'وليمة',
  type: 'feast',
  person: 'مزيد خميس',
  date: '2026/12/11',
  eventDate: '2026/12/11',
  details: '',
  branch: 'مزيد',
  createdAt: '2026-12-10T08:00:00.000Z',
};
const gatheringYesterday = {
  ...gatheringToday,
  id: '12',
  date: '2026/12/10',
  eventDate: '2026/12/10',
};
const deathToday = {
  ...gatheringToday,
  id: '13',
  category: 'condolence',
  categoryLabel: 'وفاة',
  type: 'death',
  person: 'مطلق',
};
const hidden = { ...gatheringToday, id: '14', manualHidden: true };

assert(isTodayRsvpOccasion(gatheringToday, now), 'وليمة اليوم تدخل حاضرون اليوم');
assert(!isTodayRsvpOccasion(gatheringYesterday, now), 'وليمة أمس لا تدخل');
assert(!isTodayRsvpOccasion(deathToday, now), 'وفاة ليست حضور');
assert(!isTodayRsvpOccasion(hidden, now), 'مناسبة مخفية لا تدخل');

const listed = listTodayRsvpOccasions(
  [gatheringToday, gatheringYesterday, deathToday, hidden],
  now,
);
assert(listed.length === 1 && listed[0].id === '11', 'قائمة اليوم صف واحد');

const home = readFileSync(join(root, 'src/screens/HomeScreen.tsx'), 'utf8');
assert(home.includes('حاضرون اليوم'), 'صندوق حاضرون اليوم على الرئيسية');
assert(home.includes('loadOccasionRsvpYes'), 'تحميل أسماء الحاضرين');
assert(home.includes('قل حاضر'), 'دعوة لقول حاضر إن لم يسجّل أحد');

const service = readFileSync(join(root, 'src/services/occasionRsvpYes.ts'), 'utf8');
assert(service.includes('occasion_rsvp_yes_v1'), 'دالة عامة لأسماء الحاضرين');
assert(service.includes('rpc_missing'), 'فشل مفتوح إن لم تُشغَّل الدالة');
assert(service.includes('fetchOccasionInbox'), 'صندوق المضيف احتياط إن نقصت الدالة');

if (process.exitCode) {
  console.error('verify-pulse-rsvp-today failed');
  process.exit(process.exitCode);
}
console.log('verify-pulse-rsvp-today ok');
