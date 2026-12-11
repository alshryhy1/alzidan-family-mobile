import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'alzidan_quran_bookmark_v1';

export type QuranBookmark = {
  surah: number;
  ayah: number;
};

export async function loadQuranBookmark(): Promise<QuranBookmark | null> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return null;
    const row = JSON.parse(raw) as { surah?: unknown; ayah?: unknown };
    const surah = Number(row.surah);
    const ayah = Number(row.ayah);
    if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null;
    if (!Number.isInteger(ayah) || ayah < 1) return null;
    return { surah, ayah };
  } catch {
    return null;
  }
}

export async function saveQuranBookmark(surah: number, ayah: number) {
  const next: QuranBookmark = { surah, ayah: Math.max(1, ayah) };
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* keep reading without persist */
  }
  return next;
}
