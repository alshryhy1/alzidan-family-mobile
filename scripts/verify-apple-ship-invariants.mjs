/**
 * Apple-bound branch: crash fix, store features, Pulse, Quran,
 * women hidden from public, feminine mauve + widget on female login.
 */
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

register('./ts-esm-hook.mjs', import.meta.url);

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { isPublicLineageHiddenPerson } = await import(
  pathToFileURL(join(root, 'src/utils/personVisibility.ts')).href
);
const { resolveThemeId, isVerifiedFemaleAccount, canUseOccasionSocial } = await import(
  pathToFileURL(join(root, 'src/theme/resolveThemeId.ts')).href
);
const { femininePalette, heritagePalette } = await import(
  pathToFileURL(join(root, 'src/theme.ts')).href
);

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

function hexToRgbParts(hex) {
  const h = hex.replace('#', '');
  return [
    Number.parseInt(h.slice(0, 2), 16),
    Number.parseInt(h.slice(2, 4), 16),
    Number.parseInt(h.slice(4, 6), 16),
  ];
}

console.log('apple ship invariants');

assert(isPublicLineageHiddenPerson({ gender: 'daughter' }), 'بنت تُخفى عن العامة');
assert(isPublicLineageHiddenPerson({ gender: 'أنثى' }), 'أنثى تُخفى عن العامة');
assert(isPublicLineageHiddenPerson({ gender: 'female' }), 'female تُخفى عن العامة');
assert(!isPublicLineageHiddenPerson({ gender: 'son' }), 'ابن ظاهر للعامة');
assert(!isPublicLineageHiddenPerson({ gender: 'male' }), 'ذكر ظاهر للعامة');
assert(!isPublicLineageHiddenPerson({ gender: null }), 'بلا جنس لا يُخفى كعنصر نسائي');

assert(resolveThemeId('daughter') === 'feminine', 'بنت → ثيم موف');
assert(resolveThemeId('أنثى') === 'feminine', 'أنثى → ثيم موف');
assert(resolveThemeId('son') === 'heritage', 'ابن → ثيم تراث');
assert(resolveThemeId(null) === 'heritage', 'زائر → ثيم تراث');
assert(isVerifiedFemaleAccount('ابنة'), 'ابنة حساب أنثى');
assert(canUseOccasionSocial('son'), 'الذكر يستخدم تواصل المناسبات');
assert(!canUseOccasionSocial('daughter'), 'الأنثى لا تُعامل كتواصل مناسبات الذكور');

assert(femininePalette.heroDeep === '#44333C', 'لون الموف العميق: ' + femininePalette.heroDeep);
assert(heritagePalette.heroDeep === '#0F2A24', 'لون التراث الأخضر');

const themeCtx = read('src/theme/ThemeContext.tsx');
assert(themeCtx.includes('syncWidgetTheme(id)'), 'تسجيل أنثى يزامن الودجت');
assert(themeCtx.includes("commit('heritage'"), 'الخروج يعيد التراث');
assert(themeCtx.includes('resolveThemeId(person?.gender)'), 'الثيم من جنس صف الحساب');

const bridge = read('ios/aaelhalzydan/AlzidanThemeBridge.swift');
assert(bridge.includes('themeId == "feminine" ? "feminine" : "heritage"'), 'الجسر يكتب feminine');
assert(bridge.includes('WidgetCenter.shared.reloadAllTimelines()'), 'الجسر يعيد تحميل الودجت');

const widget = read('ios/AlzidanFamilyWidget/AlzidanFamilyWidget.swift');
assert(widget.includes('static let feminine'), 'الودجت فيه ثيم موف');
assert(widget.includes('id == "feminine" ? feminine : heritage'), 'الودجت يختار الموف من App Group');
assert(widget.includes('isFinjalStillOpen'), 'الودجت يظهر الفنجال من وقت النشر لا من show_at');
assert(widget.includes('duration_hours'), 'الودجت يقرأ مدة الفنجال من details');
assert(widget.includes('☕️'), 'أيقونة فنجال في الودجت');
assert(widget.includes('normalizeHostName'), 'الودجت ينظّف عند من اسم المضيف');
const [r, g, b] = hexToRgbParts(femininePalette.heroDeep);
assert(
  widget.includes(`red: ${r} / 255`) && widget.includes(`green: ${g} / 255`) && widget.includes(`blue: ${b} / 255`),
  `ودجت feminine heroDeep يطابق JS ${femininePalette.heroDeep}`,
);

const app = JSON.parse(read('app.json'));
assert(app.expo.newArchEnabled === false, 'New Architecture off');
assert(app.expo.ios.newArchEnabled === false, 'iOS New Architecture off');
const infoPlist = read('ios/aaelhalzydan/Info.plist');
assert(infoPlist.includes('UIApplicationSceneManifest'), 'بيان المشهد موجود لإقلاع iOS 27');
assert(infoPlist.includes('$(PRODUCT_MODULE_NAME).SceneDelegate'), 'SceneDelegate مربوط في Info.plist');
const appDelegate = read('ios/aaelhalzydan/AppDelegate.swift');
assert(appDelegate.includes('class SceneDelegate'), 'SceneDelegate موجود');
assert(appDelegate.includes('factory.startReactNative'), 'المشهد يبدأ React Native');
assert(!appDelegate.includes('UIWindow(frame: UIScreen.main.bounds)'), 'النافذة لم تعد تُنشأ من AppDelegate');
assert(
  (app.expo.plugins || []).some(
    (entry) => entry === './plugins/withIosSceneLifecycle' || (Array.isArray(entry) && entry[0] === './plugins/withIosSceneLifecycle'),
  ),
  'إضافة المشهد مسجّلة حتى لا تضيع بعد prebuild',
);
assert(!read('ios/aaelhalzydan/Info.plist').includes('LSMinimumSystemVersion'), 'لا LSMinimum يطرد الأجهزة');
assert(read('src/services/appStoreGate.ts').includes('Fail-open'), 'بوابة المتجر fail-open');

const appTsx = read('App.tsx');
assert(appTsx.includes('AidRequestScreen'), 'طلب مساعدة');
assert(appTsx.includes('QuranScreen'), 'المصحف');
assert(appTsx.includes('includePubliclyHiddenPeople'), 'الشجرة الكاملة للأنثى من RPC لا للعامة');
assert(appTsx.includes('loadMemberLineageChildren'), 'تحميل فروع الأنثى من الدالة العامة');
assert(read('src/components/PulseLiveBoard.tsx').includes('SchoolBreakCard'), 'مربع الدراسة');
assert(read('src/components/PulseLiveBoard.tsx').includes('PrayerCard'), 'مربع الصلاة');
assert(read('src/components/PulseLiveBoard.tsx').includes('QuranCard'), 'مربع المصحف');
assert(read('src/services/publicData.ts').includes('publicBranchChildren'), 'عدادات الفروع بدون النساء للعامة');
assert(read('src/screens/TreeScreen.tsx').includes('includePubliclyHiddenPeople'), 'بحث الفروع يحترم الإخفاء');
assert(app.expo.extra?.supabaseUrl?.includes('supabase.co'), 'عنوان المشروع العام في extra');
assert(Boolean(app.expo.extra?.supabaseAnonKey), 'مفتاح عام في extra للمحاكي بلا .env');
assert(read('src/services/supabaseConfig.ts').includes('extra.supabaseUrl'), 'الاتصال يقرأ extra إن غاب .env');

if (process.exitCode) {
  console.error('apple ship invariants FAILED');
} else {
  console.log('apple ship invariants ok');
}
