/**
 * WhatsApp-ready greeting / condolence from ذكرى اليوم.
 */
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { buildRemembranceShareCard, remembranceShareLabel, remembranceShareWhatsAppUrl } =
  await import(pathToFileURL(join(root, 'src/utils/remembranceShareText.ts')).href);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

console.log('remembrance whatsapp card');

const birth = {
  personId: 101,
  name: 'زيدان/فهد/ريان',
  given: 'ريان',
  branchKey: 'زيدان',
  kind: 'birth',
  title: 'اليوم ميلاد ريان',
  subtitle: '',
  phrase: 'مبروك',
};
const death = {
  ...birth,
  personId: 202,
  given: 'فهد',
  kind: 'death',
  title: 'ذكرى وفاة فهد',
  phrase: 'اللهم ارحمه',
};

const birthCard = buildRemembranceShareCard(birth);
assert(birthCard.includes('عائلة مطلق الزيدان'), 'مصدر العائلة على بطاقة الميلاد');
assert(birthCard.includes('اليوم ميلاد ريان'), 'عنوان الميلاد');
assert(birthCard.includes('ريان'), 'الاسم المعطى ريان');
assert(!birthCard.includes('زيدان/فهد'), 'لا يُرسل مسار الشجرة');
assert(birthCard.includes('مبروك'), 'تهنئة جاهزة');
assert(remembranceShareLabel('birth') === 'واتساب', 'زر الميلاد: واتساب');

const deathCard = buildRemembranceShareCard(death);
assert(deathCard.includes('ذكرى وفاة فهد'), 'عنوان الذكرى');
assert(deathCard.includes('اللهم ارحمه'), 'دعاء جاهز');
assert(remembranceShareLabel('death') === 'شارك', 'زر الوفاة: شارك');

const url = remembranceShareWhatsAppUrl(birth);
assert(url.startsWith('whatsapp://send?text='), 'يفتح واتساب بالنص الجاهز');
assert(!url.includes('wa.me'), 'لا wa.me بدون رقم');

const src = readFileSync(join(root, 'src/utils/remembranceShareCard.ts'), 'utf8');
assert(src.includes('Share.share'), 'ورقة المشاركة إن لم يُثبت واتساب');
assert(src.includes('whatsapp://send?text=') || src.includes('remembranceShareWhatsAppUrl'), 'نفس مسار مشاركة المناسبة');

const home = readFileSync(join(root, 'src/screens/HomeScreen.tsx'), 'utf8');
assert(home.includes('shareRemembranceToWhatsApp'), 'ذكرى اليوم مربوطة بواتساب');
assert(home.includes('remembranceShareLabel'), 'زر المشاركة على صف الذكرى');

if (process.exitCode) {
  console.error('verify-remembrance-share failed');
  process.exit(process.exitCode);
}
console.log('verify-remembrance-share ok');
