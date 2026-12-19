import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

export type QuranReciterId = 'shuraim' | 'alafasy';

export type QuranReciter = {
  id: QuranReciterId;
  name: string;
};

const RECITER_PREF = 'alzidan_quran_reciter_v1';

export const QURAN_RECITERS: readonly QuranReciter[] = [
  { id: 'shuraim', name: 'سعود الشريم' },
  { id: 'alafasy', name: 'مشاري راشد العفاسي' },
];

export const DEFAULT_QURAN_RECITER_ID: QuranReciterId = 'shuraim';
export const QURAN_RECITER_NAME = QURAN_RECITERS[0].name;

type AudioStatus = {
  didJustFinish?: boolean;
  playing?: boolean;
};

type AudioPlayer = {
  play: () => void;
  pause: () => void;
  remove?: () => void;
  release?: () => void;
  addListener?: (event: 'playbackStatusUpdate', listener: (status: AudioStatus) => void) => { remove: () => void };
  setActiveForLockScreen?: (
    active: boolean,
    metadata?: { title?: string; artist?: string; albumTitle?: string },
  ) => void;
  clearLockScreenControls?: () => void;
};

type AudioModule = {
  setAudioModeAsync: (mode: {
    playsInSilentMode: boolean;
    shouldPlayInBackground?: boolean;
    interruptionMode?: 'doNotMix' | 'duckOthers' | 'mixWithOthers';
  }) => Promise<void>;
  createAudioPlayer: (
    source: string | { uri: string },
    options?: { keepAudioSessionActive?: boolean },
  ) => AudioPlayer;
};

let player: AudioPlayer | null = null;
let playingSurah = 0;
let playingReciter: QuranReciterId | null = null;
let statusSub: { remove: () => void } | null = null;

function loadAudio(): AudioModule | null {
  try {
    const { requireOptionalNativeModule } = require('expo-modules-core') as {
      requireOptionalNativeModule: (name: string) => unknown;
    };
    if (!requireOptionalNativeModule('ExpoAudio')) return null;
    return require('expo-audio') as AudioModule;
  } catch {
    return null;
  }
}

function pad3(n: number) {
  return String(n).padStart(3, '0');
}

function isReciterId(value: string): value is QuranReciterId {
  return QURAN_RECITERS.some((row) => row.id === value);
}

export function reciterName(id: QuranReciterId) {
  return QURAN_RECITERS.find((row) => row.id === id)?.name || QURAN_RECITER_NAME;
}

export async function loadQuranReciterId(): Promise<QuranReciterId> {
  try {
    const raw = String((await AsyncStorage.getItem(RECITER_PREF)) || '').trim();
    if (isReciterId(raw)) return raw;
  } catch {
    /* keep default */
  }
  return DEFAULT_QURAN_RECITER_ID;
}

export async function saveQuranReciterId(id: QuranReciterId) {
  try {
    await AsyncStorage.setItem(RECITER_PREF, id);
  } catch {
    /* ignore */
  }
  return id;
}

function reciterDir(id: QuranReciterId) {
  const root = FileSystem.documentDirectory;
  if (!root) return null;
  return `${root}quran/${id}/`;
}

export function reciterLocalUri(surah: number, id: QuranReciterId = DEFAULT_QURAN_RECITER_ID) {
  const dir = reciterDir(id);
  if (!dir) return null;
  return `${dir}${pad3(surah)}.mp3`;
}

export function reciterRemoteUrls(surah: number, id: QuranReciterId = DEFAULT_QURAN_RECITER_ID) {
  const n = pad3(surah);
  if (id === 'shuraim') {
    return [
      `https://server7.mp3quran.net/shur/${n}.mp3`,
      `https://cdn.mp3quran.net/audio/saud-shuraim/r1/${n}.mp3`,
    ];
  }
  return [
    `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surah}.mp3`,
    `https://server8.mp3quran.net/afs/${n}.mp3`,
  ];
}

export async function reciterIsDownloaded(
  surah: number,
  id: QuranReciterId = DEFAULT_QURAN_RECITER_ID,
) {
  const uri = reciterLocalUri(surah, id);
  if (!uri) return false;
  const info = await FileSystem.getInfoAsync(uri);
  return Boolean(info.exists && (info.size || 0) > 1024);
}

async function removeIfExists(uri: string) {
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    /* ignore */
  }
}

export async function downloadReciterSurah(
  surah: number,
  onProgress?: (ratio: number) => void,
  id: QuranReciterId = DEFAULT_QURAN_RECITER_ID,
) {
  const dir = reciterDir(id);
  const dest = reciterLocalUri(surah, id);
  if (!dir || !dest) throw new Error('تعذر حفظ التلاوة على الجهاز.');
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  if (await reciterIsDownloaded(surah, id)) {
    onProgress?.(1);
    return dest;
  }

  let lastError: unknown = null;
  for (const url of reciterRemoteUrls(surah, id)) {
    const part = `${dest}.part`;
    await removeIfExists(part);
    try {
      const task = FileSystem.createDownloadResumable(
        url,
        part,
        {},
        ({ totalBytesWritten, totalBytesExpectedToWrite }) => {
          if (totalBytesExpectedToWrite > 0) {
            onProgress?.(Math.min(1, totalBytesWritten / totalBytesExpectedToWrite));
          }
        },
      );
      const result = await task.downloadAsync();
      const status = Number(result?.status || 0);
      if (status >= 200 && status < 300) {
        await FileSystem.moveAsync({ from: part, to: dest });
        onProgress?.(1);
        return dest;
      }
      lastError = new Error(`HTTP ${status || 'fail'}`);
      await removeIfExists(part);
    } catch (error) {
      lastError = error;
      await removeIfExists(part);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('تعذر تحميل التلاوة.');
}

function clearLockScreen() {
  try {
    player?.clearLockScreenControls?.();
  } catch {
    try {
      player?.setActiveForLockScreen?.(false);
    } catch {
      /* ignore */
    }
  }
}

export function stopReciter() {
  statusSub?.remove();
  statusSub = null;
  if (!player) {
    playingSurah = 0;
    playingReciter = null;
    return;
  }
  clearLockScreen();
  try {
    player.pause();
  } catch {
    /* ignore */
  }
  try {
    player.remove?.();
  } catch {
    player.release?.();
  }
  player = null;
  playingSurah = 0;
  playingReciter = null;
}

export function reciterPlayingSurah() {
  return playingSurah;
}

export function reciterPlayingId() {
  return playingReciter;
}

export async function playReciterSurah(
  surah: number,
  id: QuranReciterId = DEFAULT_QURAN_RECITER_ID,
) {
  const audio = loadAudio();
  if (!audio) throw new Error('الصوت غير متاح على هذا الجهاز.');
  const local = reciterLocalUri(surah, id);
  if (!local) throw new Error('تعذر قراءة الملف.');
  const ready = await reciterIsDownloaded(surah, id);
  if (!ready) throw new Error('حمّل التلاوة مرة واحدة ثم تُقرأ بلا نت.');
  await audio.setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
  stopReciter();
  // keepAudioSessionActive: session stays up across pause/finish so lock/background keep audio.
  player = audio.createAudioPlayer(
    { uri: local },
    { keepAudioSessionActive: true },
  );
  playingSurah = surah;
  playingReciter = id;
  statusSub =
    player.addListener?.('playbackStatusUpdate', (status) => {
      if (status?.didJustFinish) stopReciter();
    }) || null;
  try {
    player.setActiveForLockScreen?.(true, {
      title: `سورة ${surah}`,
      artist: reciterName(id),
      albumTitle: 'المصحف الشريف',
    });
  } catch {
    /* lock screen controls optional */
  }
  player.play();
}

export function pauseReciter() {
  try {
    player?.pause();
  } catch {
    /* ignore */
  }
  // Keep playingSurah so UI can resume; clear only on stopReciter.
  playingSurah = 0;
  playingReciter = null;
}

/** True while a player exists (even if paused). */
export function reciterHasPlayer() {
  return Boolean(player);
}
