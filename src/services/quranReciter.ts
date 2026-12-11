import * as FileSystem from 'expo-file-system/legacy';

export const QURAN_RECITER_NAME = 'مشاري راشد العفاسي';

const RECITER_ID = 'alafasy';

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
};

type AudioModule = {
  setAudioModeAsync: (mode: { playsInSilentMode: boolean }) => Promise<void>;
  createAudioPlayer: (source: string | { uri: string }) => AudioPlayer;
};

let player: AudioPlayer | null = null;
let playingSurah = 0;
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

function reciterDir() {
  const root = FileSystem.documentDirectory;
  if (!root) return null;
  return `${root}quran/${RECITER_ID}/`;
}

export function reciterLocalUri(surah: number) {
  const dir = reciterDir();
  if (!dir) return null;
  return `${dir}${pad3(surah)}.mp3`;
}

export function reciterRemoteUrls(surah: number) {
  const n = pad3(surah);
  return [
    `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surah}.mp3`,
    `https://server8.mp3quran.net/afs/${n}.mp3`,
  ];
}

export async function reciterIsDownloaded(surah: number) {
  const uri = reciterLocalUri(surah);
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
) {
  const dir = reciterDir();
  const dest = reciterLocalUri(surah);
  if (!dir || !dest) throw new Error('تعذر حفظ التلاوة على الجهاز.');
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  if (await reciterIsDownloaded(surah)) {
    onProgress?.(1);
    return dest;
  }

  let lastError: unknown = null;
  for (const url of reciterRemoteUrls(surah)) {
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

export function stopReciter() {
  statusSub?.remove();
  statusSub = null;
  if (!player) {
    playingSurah = 0;
    return;
  }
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
}

export function reciterPlayingSurah() {
  return playingSurah;
}

export async function playReciterSurah(surah: number) {
  const audio = loadAudio();
  if (!audio) throw new Error('الصوت غير متاح على هذا الجهاز.');
  const local = reciterLocalUri(surah);
  if (!local) throw new Error('تعذر قراءة الملف.');
  const ready = await reciterIsDownloaded(surah);
  if (!ready) throw new Error('حمّل التلاوة مرة واحدة ثم تُقرأ بلا نت.');
  await audio.setAudioModeAsync({ playsInSilentMode: true });
  stopReciter();
  player = audio.createAudioPlayer({ uri: local });
  playingSurah = surah;
  statusSub = player.addListener?.('playbackStatusUpdate', (status) => {
    if (status?.didJustFinish) stopReciter();
  }) || null;
  player.play();
}

export function pauseReciter() {
  try {
    player?.pause();
  } catch {
    /* ignore */
  }
  playingSurah = 0;
}
