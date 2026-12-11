export type QuranSurah = {
  n: number;
  name: string;
  ayahs: string[];
};

const LABELS = [
  'الفاتحة',
  'البقرة',
  'آل عمران',
  'النساء',
  'المائدة',
  'الأنعام',
  'الأعراف',
  'الأنفال',
  'التوبة',
  'يونس',
  'هود',
  'يوسف',
  'الرعد',
  'إبراهيم',
  'الحجر',
  'النحل',
  'الإسراء',
  'الكهف',
  'مريم',
  'طه',
  'الأنبياء',
  'الحج',
  'المؤمنون',
  'النور',
  'الفرقان',
  'الشعراء',
  'النمل',
  'القصص',
  'العنكبوت',
  'الروم',
  'لقمان',
  'السجدة',
  'الأحزاب',
  'سبأ',
  'فاطر',
  'يس',
  'الصافات',
  'ص',
  'الزمر',
  'غافر',
  'فصلت',
  'الشورى',
  'الزخرف',
  'الدخان',
  'الجاثية',
  'الأحقاف',
  'محمد',
  'الفتح',
  'الحجرات',
  'ق',
  'الذاريات',
  'الطور',
  'النجم',
  'القمر',
  'الرحمن',
  'الواقعة',
  'الحديد',
  'المجادلة',
  'الحشر',
  'الممتحنة',
  'الصف',
  'الجمعة',
  'المنافقون',
  'التغابن',
  'الطلاق',
  'التحريم',
  'الملك',
  'القلم',
  'الحاقة',
  'المعارج',
  'نوح',
  'الجن',
  'المزمل',
  'المدثر',
  'القيامة',
  'الإنسان',
  'المرسلات',
  'النبأ',
  'النازعات',
  'عبس',
  'التكوير',
  'الانفطار',
  'المطففين',
  'الانشقاق',
  'البروج',
  'الطارق',
  'الأعلى',
  'الغاشية',
  'الفجر',
  'البلد',
  'الشمس',
  'الليل',
  'الضحى',
  'الشرح',
  'التين',
  'العلق',
  'القدر',
  'البينة',
  'الزلزلة',
  'العاديات',
  'القارعة',
  'التكاثر',
  'العصر',
  'الهمزة',
  'الفيل',
  'قريش',
  'الماعون',
  'الكوثر',
  'الكافرون',
  'النصر',
  'المسد',
  'الإخلاص',
  'الفلق',
  'الناس',
];

export const BISMILLAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
export const QURAN_SURAH_COUNT = 114;
export const QURAN_AYAH_COUNT = 6236;

export function showsBismillah(n: number) {
  return n !== 1 && n !== 9;
}

export function quranSurahLabel(n: number) {
  return LABELS[n - 1] || `سورة ${n}`;
}

export function ayahCountLabel(count: number) {
  if (count === 1) return 'آية';
  if (count === 2) return 'آيتان';
  if (count >= 3 && count <= 10) return `${count} آيات`;
  return `${count} آية`;
}

export function stripPrefixedBismillah(text: string) {
  const t = String(text || '')
    .replace(/^\uFEFF/, '')
    .trim();
  const match =
    t.match(/^بِسْمِ[\s\S]{0,120}?ٱلرَّحِيمِ\s*/) ||
    t.match(/^بِسْمِ[\s\S]{0,120}?الرَّحِيمِ\s*/);
  if (!match) return t;
  return t.slice(match[0].length).trim();
}

function loadRaw(): { surahs: Array<{ n: number; name: string; ayahs: string[] }> } {
  return require('../../assets/quran/mushaf.json') as {
    surahs: Array<{ n: number; name: string; ayahs: string[] }>;
  };
}

function normalizeSurah(raw: { n: number; name: string; ayahs: string[] }): QuranSurah {
  const ayahs = (raw.ayahs || []).map((item, index) => {
    const cleaned = String(item || '')
      .replace(/^\uFEFF/, '')
      .trim();
    if (index === 0 && showsBismillah(raw.n)) {
      return stripPrefixedBismillah(cleaned);
    }
    return cleaned;
  });
  return { n: Number(raw.n) || 0, name: String(raw.name || ''), ayahs };
}

let cached: QuranSurah[] | null = null;

export function listQuranSurahs(): QuranSurah[] {
  if (!cached) {
    cached = loadRaw().surahs.map(normalizeSurah);
  }
  return cached;
}

export function quranSurah(n: number): QuranSurah | null {
  const row = listQuranSurahs().find((item) => item.n === n);
  return row || null;
}

export function filterQuranSurahs(query: string) {
  const q = String(query || '')
    .trim()
    .replace(/[^\d\u0600-\u06FF\s]/g, '');
  if (!q) return listQuranSurahs();
  const asNum = Number(q);
  return listQuranSurahs().filter((row) => {
    if (Number.isFinite(asNum) && asNum > 0 && row.n === asNum) return true;
    const label = quranSurahLabel(row.n);
    return label.includes(q) || row.name.includes(q);
  });
}
