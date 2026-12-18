/**
 * Offline mushaf: 114 surahs / 6236 ayahs bundled, reciter is cache-once not IPA audio.
 */
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const {
  QURAN_AYAH_COUNT,
  QURAN_SURAH_COUNT,
  ayahCountLabel,
  quranSurahLabel,
  showsBismillah,
  stripPrefixedBismillah,
} = await import(pathToFileURL(join(root, 'src/utils/quranMushaf.ts')).href);

function assert(cond, message) {
  if (cond) {
    console.log('  ok  ' + message);
    return;
  }
  console.error('  FAIL  ' + message);
  process.exitCode = 1;
}

const mushafPath = join(root, 'assets/quran/mushaf.json');
const pack = JSON.parse(readFileSync(mushafPath, 'utf8'));
const surahs = pack.surahs || [];
const ayahTotal = surahs.reduce((sum, row) => sum + (row.ayahs || []).length, 0);

console.log('quran mushaf');

assert(QURAN_SURAH_COUNT === 114, 'ثابت السور = 114');
assert(QURAN_AYAH_COUNT === 6236, 'ثابت الآيات = 6236');
assert(surahs.length === 114, 'الملف فيه 114 سورة: ' + surahs.length);
assert(ayahTotal === 6236, 'الملف فيه 6236 آية: ' + ayahTotal);
assert(surahs[0]?.n === 1 && surahs[0].ayahs.length === 7, 'الفاتحة 7 آيات');
assert(surahs[1]?.n === 2 && surahs[1].ayahs.length === 286, 'البقرة 286 آية');
assert(surahs[8]?.n === 9 && surahs[8].ayahs.length === 129, 'التوبة 129 آية');
assert(surahs[113]?.n === 114 && surahs[113].ayahs.length === 6, 'الناس 6 آيات');
assert(quranSurahLabel(1) === 'الفاتحة', 'اسم الفاتحة');
assert(quranSurahLabel(2) === 'البقرة', 'اسم البقرة');
assert(quranSurahLabel(9) === 'التوبة', 'اسم التوبة');
assert(quranSurahLabel(114) === 'الناس', 'اسم الناس');
assert(showsBismillah(1) === false, 'الفاتحة: البسملة آية');
assert(showsBismillah(9) === false, 'التوبة بلا بسملة');
assert(showsBismillah(2) === true, 'البقرة بسملة رأس');
assert(ayahCountLabel(7) === '7 آيات', 'تسمية 7 آيات');
assert(ayahCountLabel(286) === '286 آية', 'تسمية 286 آية');

const baqarahFirst = stripPrefixedBismillah(String(surahs[1].ayahs[0] || '').replace(/^\uFEFF/, ''));
assert(baqarahFirst.startsWith('الٓمٓ') || baqarahFirst.startsWith('الم'), 'البسملة تُنزع من أول البقرة: ' + baqarahFirst.slice(0, 12));
assert(!baqarahFirst.startsWith('بِسْمِ'), 'أول البقرة ليس بسملة مكررة');

const tawbahFirst = String(surahs[8].ayahs[0] || '').replace(/^\uFEFF/, '');
assert(tawbahFirst.startsWith('بَرَآءَةٌ'), 'التوبة تبدأ ببراءة');

const reciterSrc = readFileSync(join(root, 'src/services/quranReciter.ts'), 'utf8');
assert(reciterSrc.includes('سعود الشريم'), 'اسم القارئ الشريم');
assert(reciterSrc.includes("id: 'shuraim'"), 'الشريم هو قارئ في القائمة');
assert(reciterSrc.includes('DEFAULT_QURAN_RECITER_ID: QuranReciterId = \'shuraim\''), 'الافتراضي سعود الشريم');
assert(reciterSrc.includes('server7.mp3quran.net/shur/'), 'مصدر تلاوة الشريم mp3quran');
assert(reciterSrc.includes('cdn.mp3quran.net/audio/saud-shuraim/r1/'), 'احتياط الشريم على cdn.mp3quran');
assert(reciterSrc.includes('مشاري راشد العفاسي'), 'العفاسي يبقى خيارًا');
assert(reciterSrc.includes('cdn.islamic.network/quran/audio-surah/128/ar.alafasy'), 'مصدر تلاوة العفاسي');
assert(!reciterSrc.includes("require('../../assets"), 'التلاوة ليست ملفاً مضمّناً');

const app = readFileSync(join(root, 'App.tsx'), 'utf8');
const home = readFileSync(join(root, 'src/screens/HomeScreen.tsx'), 'utf8');
const board = readFileSync(join(root, 'src/components/PulseLiveBoard.tsx'), 'utf8');
assert(app.includes('QuranScreen'), 'App يفتح شاشة المصحف');
assert(app.includes("screen !== 'quran'"), 'شريط التبويب يُخفى في المصحف');
assert(home.includes('onOpenQuran'), 'النبض يفتح المصحف');
assert(board.includes('function QuranCard'), 'بلاطة المصحف في مربعات النبض');
assert(board.includes('المصحف'), 'عنوان البلاطة: المصحف');
assert(board.includes('onOpenQuran'), 'البلاطة تُضغط للفتح');
assert(
  board.includes("onOpenQuran && show.has('presence')"),
  'البلاطة مرة واحدة تحت المتواجدين لا في مربعين',
);
assert(
  [...home.matchAll(/onOpenQuran=\{onOpenQuran\}/g)].length === 1,
  'النبض يمرر المصحف للوحة الحضور فقط',
);

const quranScreen = readFileSync(join(root, 'src/screens/QuranScreen.tsx'), 'utf8');
const sceneShell = readFileSync(join(root, 'src/components/scene/SceneShell.tsx'), 'utf8');
assert(quranScreen.includes('QURAN_RECITERS'), 'شاشة المصحف تعرض اختيار القارئ');
assert(quranScreen.includes('سعود الشريم') || reciterSrc.includes('سعود الشريم'), 'اسم الشريم ظاهر للقارئ');
assert(quranScreen.includes('رجوع للنبض'), 'زر خروج للنبض من المصحف');
assert(quranScreen.includes('goHome'), 'الخروج يعود للنبض');
assert(
  /goHome\s*=\s*\(\)\s*=>\s*\{[^}]*onBack\(\);/s.test(quranScreen) &&
    !/goHome\s*=\s*\(\)\s*=>\s*\{[^}]*stopReciter/s.test(quranScreen),
  'الخروج لا يوقف التلاوة — تبقى في الخلفية',
);
assert(quranScreen.includes('onSwipeBack='), 'المصحف يفعّل السحب للرجوع');
assert(sceneShell.includes('onSwipeBack'), 'غلاف الشاشة يدعم السحب يمين/يسار للرجوع');
assert(sceneShell.includes('useSwipeBack'), 'السحب عبر useSwipeBack على جذر الشاشة');
const swipeHook = readFileSync(join(root, 'src/hooks/useSwipeBack.ts'), 'utf8');
assert(swipeHook.includes('PanResponder'), 'خطاف السحب يستخدم PanResponder');
assert(
  quranScreen.includes('styles.ayahText') &&
    quranScreen.includes('styles.ayahNum') &&
    !/<Text style=\{styles\.ayahText\}>\{ayah\}<Text style=\{styles\.ayahNum\}>/.test(quranScreen),
  'الآية ورقمها نصّان منفصلان بلا تداخل (منع الطمس)',
);
assert(reciterSrc.includes('shouldPlayInBackground: true'), 'وضع الصوت يدعم التلاوة في الخلفية');
assert(reciterSrc.includes('keepAudioSessionActive: true'), 'جلسة الصوت تبقى نشطة بعد القفل');
assert(quranScreen.includes('hardwareBackPress'), 'زر الرجوع في الجهاز يخرج من السورة ثم المصحف');

if (process.exitCode) {
  console.error('quran mushaf FAILED');
} else {
  console.log('quran mushaf ok');
}
