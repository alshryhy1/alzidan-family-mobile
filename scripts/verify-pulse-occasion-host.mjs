/**
 * Pulse / occasions — every type uses one consistent «نوع · شخص» line.
 */
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const {
  formatOccasionPersonPhrase,
  formatPulseOccasionHeadline,
  formatSinceVisitOccasionCopy,
  normalizeOccasionHost,
  occasionPersonUsesInda,
  occasionTypeLabel,
} = await import(pathToFileURL(join(root, 'src/utils/pulseOccasionHost.ts')).href);
const { occasionHeadline } = await import(
  pathToFileURL(join(root, 'src/utils/pulseTodayRsvp.ts')).href
);
const { sinceVisitSummary } = await import(
  pathToFileURL(join(root, 'src/utils/familyVoiceCopy.ts')).href
);
const { MOBILE_EVENT_TYPES } = await import(
  pathToFileURL(join(root, 'src/utils/eventRequestMessage.ts')).href
);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

console.log('pulse occasion host + types');

assert(normalizeOccasionHost('ابو هيثم') === 'ابو هيثم', 'اسم كامل بلا قطع');
assert(normalizeOccasionHost('عند ابو هيثم') === 'ابو هيثم', 'نزع عند من الحقل');
assert(occasionPersonUsesInda('finjal_isha'), 'فنجال يستخدم عند');
assert(occasionPersonUsesInda('feast'), 'وليمة تستخدم عند');
assert(!occasionPersonUsesInda('wedding'), 'زواج بلا عند');
assert(!occasionPersonUsesInda('birth'), 'مولود بلا عند');
assert(!occasionPersonUsesInda('sick'), 'مريض بلا عند');
assert(!occasionPersonUsesInda('death'), 'وفاة بلا عند');

const finjal = {
  categoryLabel: 'دعوة',
  title: 'فنجال بعد صلاة العشاء',
  person: 'عند ابو هيثم',
  type: 'finjal_isha',
};
assert(
  formatPulseOccasionHeadline(finjal) === 'فنجال بعد صلاة العشاء · عند ابو هيثم',
  'فنجال موحّد',
);
assert(occasionHeadline(finjal) === formatPulseOccasionHeadline(finjal), 'حاضرون = نفس السطر');

const wedding = {
  categoryLabel: 'دعوة',
  title: 'حفل زواج',
  person: 'محمد',
  type: 'wedding',
};
assert(formatPulseOccasionHeadline(wedding) === 'حفل زواج · محمد', 'زواج بلا عند');

const birth = {
  categoryLabel: 'فرح',
  title: 'مولود جديد',
  person: 'سعد',
  type: 'birth',
};
assert(formatPulseOccasionHeadline(birth) === 'مولود جديد · سعد', 'مولود بلا عند');

const sick = {
  categoryLabel: 'اطمئنان',
  title: 'مريض',
  person: 'فهد',
  type: 'sick',
};
assert(formatPulseOccasionHeadline(sick) === 'مريض · فهد', 'صحة بلا عند');

const death = {
  categoryLabel: 'تعزية',
  title: 'إعلان وفاة',
  person: 'مطلق',
  type: 'death',
};
assert(formatPulseOccasionHeadline(death) === 'إعلان وفاة · مطلق', 'وفاة بلا عند');
assert(
  formatSinceVisitOccasionCopy(death).title === 'عزاء' &&
    formatSinceVisitOccasionCopy(death).subtitle === 'مطلق',
  'منذ آخر زيارة — عزاء',
);
assert(
  formatSinceVisitOccasionCopy(finjal).subtitle === 'عند ابو هيثم',
  'منذ آخر زيارة — عند للمضيف',
);

assert(
  sinceVisitSummary([
    {
      kind: 'happy',
      title: 'فنجال بعد صلاة العشاء',
      subtitle: 'عند ابو هيثم',
    },
  ]) === 'فاتك فنجال بعد صلاة العشاء · عند ابو هيثم.',
  'ملخص آخر زيارة بنفس الفاصل',
);

// Every catalog type produces a non-empty specific headline (not bare «دعوة»).
for (const meta of MOBILE_EVENT_TYPES) {
  const line = formatPulseOccasionHeadline({
    categoryLabel: 'دعوة',
    title: meta.label,
    person: 'ابو هيثم',
    type: meta.key,
  });
  assert(line.includes(meta.label), `نوع ${meta.key} يظهر اسمه`);
  assert(!line.startsWith('دعوة ·') || meta.label === 'دعوة', `نوع ${meta.key} لا يُختصر لدعوة`);
  const phrase = formatOccasionPersonPhrase({ person: 'ابو هيثم', type: meta.key });
  if (occasionPersonUsesInda(meta.key)) {
    assert(phrase === 'عند ابو هيثم', `${meta.key}: عند المضيف`);
  } else {
    assert(phrase === 'ابو هيثم', `${meta.key}: الاسم بلا عند`);
  }
  assert(occasionTypeLabel({ title: '', categoryLabel: 'دعوة', type: meta.key }) === meta.label, `${meta.key}: تسمية النوع`);
}

if (process.exitCode) {
  console.error('pulse occasion host FAILED');
  process.exit(process.exitCode);
}
console.log('pulse occasion host ok');
