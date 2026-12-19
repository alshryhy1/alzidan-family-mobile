/**
 * بطاقة الحساب تعرض كل الزوجات النشطات، لا الزوجة الأولى فقط.
 */
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { buildSelfPathRings } = await import(
  pathToFileURL(join(root, 'src/utils/selfPath.ts')).href
);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

const self = {
  id: 120,
  branchKey: 'مزيد',
  parentName: 'مزيد بن مطلق بن زيدان/خميس/دليميك/خميس',
  name: 'مزيد بن مطلق بن زيدان/خميس/دليميك/خميس/حسن',
};

console.log('self path wives');

const one = buildSelfPathRings(self, {
  spousePartnerName: 'سهله مطلق دليميك خميس',
  spousePartnerNames: ['سهله مطلق دليميك خميس'],
  spouseRole: 'husband',
  siblingNames: [],
  childNames: [],
  branchLabel: 'مزيد',
});
const oneRing = one.find((row) => row.key === 'marriage');
assert(oneRing?.ring === 'زوجتي', 'زوجة واحدة تبقى زوجتي');
assert(oneRing?.detail === 'سهله مطلق دليميك خميس', 'اسم الزوجة الواحدة');

const two = buildSelfPathRings(self, {
  spousePartnerName: 'سهله مطلق دليميك خميس · عبير صالح',
  spousePartnerNames: ['سهله مطلق دليميك خميس', 'عبير صالح'],
  spouseRole: 'husband',
  siblingNames: [],
  childNames: [],
  branchLabel: 'مزيد',
});
const twoRing = two.find((row) => row.key === 'marriage');
assert(twoRing?.ring === 'زوجاتي', 'زوجتان تظهران تحت زوجاتي');
assert(
  twoRing?.detail === 'سهله مطلق دليميك خميس · عبير صالح',
  'الاسسان ظاهران معًا',
);

const wifeView = buildSelfPathRings(self, {
  spousePartnerName: 'حسن',
  spousePartnerNames: ['حسن'],
  spouseRole: 'wife',
  siblingNames: [],
  childNames: [],
  branchLabel: 'مزيد',
});
assert(wifeView.find((row) => row.key === 'marriage')?.ring === 'زوجي', 'حساب الزوجة يبقى زوجي');

if (!process.exitCode) console.log('self path wives ok');
