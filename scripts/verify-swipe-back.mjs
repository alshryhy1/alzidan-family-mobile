/**
 * Every opened screen with a back button must also support left/right swipe back.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

function read(rel) {
  return readFileSync(join(root, rel), 'utf8');
}

console.log('swipe back');

const hook = read('src/hooks/useSwipeBack.ts');
assert(hook.includes('export function useSwipeBack'), 'useSwipeBack موجود');
assert(hook.includes('Math.abs(gesture.dx)'), 'السحب يمين ويسار معًا');

const shell = read('src/components/scene/SceneShell.tsx');
assert(shell.includes('onSwipeBack'), 'SceneShell يقبل onSwipeBack');
assert(shell.includes('useSwipeBack'), 'SceneShell يستخدم الخطاف');

const wired = [
  ['src/screens/QuranScreen.tsx', 'المصحف'],
  ['src/screens/GivingScreen.tsx', 'التبرع'],
  ['src/screens/AidRequestScreen.tsx', 'طلب المساعدة'],
  ['src/screens/FamilyBoardScreen.tsx', 'لوحة العائلة'],
  ['src/screens/FamilyAdminScreen.tsx', 'إدارة العائلة'],
  ['src/screens/WomenAdminScreen.tsx', 'إدارة النساء'],
  ['src/screens/DelegateInboxScreen.tsx', 'طلبات الفرع'],
  ['src/screens/TreeScreen.tsx', 'الشجرة'],
  ['src/screens/MemoryScreen.tsx', 'الذاكرة (التفاصيل)'],
];

for (const [path, label] of wired) {
  assert(read(path).includes('onSwipeBack'), `${label}: onSwipeBack`);
}

const encounter = read('src/screens/PersonEncounterScreen.tsx');
assert(encounter.includes('useSwipeBack'), 'بطاقة الشخص: useSwipeBack');
assert(encounter.includes('swipeBackHandlers'), 'بطاقة الشخص: handlers على الجذر');

if (process.exitCode) {
  console.error('swipe back FAILED');
} else {
  console.log('swipe back ok');
}
