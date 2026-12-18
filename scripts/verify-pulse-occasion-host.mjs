/**
 * Pulse occasion host name — full name + consistent «عند …» line.
 */
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const {
  formatOccasionHostPhrase,
  formatPulseOccasionHeadline,
  normalizeOccasionHost,
} = await import(pathToFileURL(join(root, 'src/utils/pulseOccasionHost.ts')).href);
const { occasionHeadline } = await import(
  pathToFileURL(join(root, 'src/utils/pulseTodayRsvp.ts')).href
);
const { sinceVisitSummary } = await import(
  pathToFileURL(join(root, 'src/utils/familyVoiceCopy.ts')).href
);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

console.log('pulse occasion host');

assert(normalizeOccasionHost('ابو هيثم') === 'ابو هيثم', 'اسم كامل بلا قطع');
assert(normalizeOccasionHost('عند ابو هيثم') === 'ابو هيثم', 'نزع عند من الحقل');
assert(normalizeOccasionHost('عند أبو هيثم') === 'أبو هيثم', 'نزع عند مع أبو');
assert(formatOccasionHostPhrase('ابو هيثم') === 'عند ابو هيثم', 'عبارة عند');
assert(formatOccasionHostPhrase('عند ابو هيثم') === 'عند ابو هيثم', 'لا تكرار عند');

const finjal = {
  categoryLabel: 'دعوة',
  title: 'فنجال بعد صلاة العشاء',
  person: 'عند ابو هيثم',
  type: 'finjal_isha',
};
assert(
  formatPulseOccasionHeadline(finjal) === 'فنجال بعد صلاة العشاء · عند ابو هيثم',
  'سطر نبض موحّد',
);
assert(
  occasionHeadline(finjal) === 'فنجال بعد صلاة العشاء · عند ابو هيثم',
  'حاضرون اليوم لا يقطع عند',
);
assert(
  occasionHeadline({ ...finjal, person: 'ابو هيثم' }) ===
    'فنجال بعد صلاة العشاء · عند ابو هيثم',
  'اسم بلا عند يظهر مع عند',
);

assert(
  sinceVisitSummary([
    {
      kind: 'happy',
      title: 'فنجال بعد صلاة العشاء',
      subtitle: 'عند ابو هيثم',
    },
  ]) === 'فاتك فنجال بعد صلاة العشاء · عند ابو هيثم.',
  'منذ آخر زيارة بنفس صياغة البطاقة',
);

if (process.exitCode) {
  console.error('pulse occasion host FAILED');
  process.exit(process.exitCode);
}
console.log('pulse occasion host ok');
