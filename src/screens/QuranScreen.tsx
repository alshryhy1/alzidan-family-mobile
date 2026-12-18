import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, PanResponder, Pressable, Text, TextInput, View } from 'react-native';

import { SceneShell } from '../components/scene';
import {
  DEFAULT_QURAN_RECITER_ID,
  downloadReciterSurah,
  loadQuranReciterId,
  pauseReciter,
  playReciterSurah,
  QURAN_RECITERS,
  reciterIsDownloaded,
  reciterName,
  reciterPlayingId,
  reciterPlayingSurah,
  saveQuranReciterId,
  stopReciter,
  type QuranReciterId,
} from '../services/quranReciter';
import { loadQuranBookmark, saveQuranBookmark, type QuranBookmark } from '../services/quranBookmark';
import { spacing, typography, type ThemePalette } from '../theme';
import { useThemePalette } from '../theme/ThemeContext';
import { useThemedStyles } from '../theme/useThemedStyles';
import {
  ayahCountLabel,
  BISMILLAH,
  filterQuranSurahs,
  quranSurah,
  quranSurahLabel,
  showsBismillah,
  type QuranSurah,
} from '../utils/quranMushaf';

type QuranScreenProps = {
  onBack: () => void;
};

const SWIPE_DX = 56;
const SWIPE_RATIO = 1.35;

export function QuranScreen({ onBack }: QuranScreenProps) {
  const p = useThemePalette();
  const styles = useThemedStyles(quranStyles);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<QuranSurah | null>(null);
  const [bookmark, setBookmark] = useState<QuranBookmark | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState('');
  const [reciterId, setReciterId] = useState<QuranReciterId>(DEFAULT_QURAN_RECITER_ID);
  const openRef = useRef<QuranSurah | null>(null);
  openRef.current = open;

  const rows = useMemo(() => filterQuranSurahs(query), [query]);

  useEffect(() => {
    void loadQuranBookmark().then(setBookmark);
    void loadQuranReciterId().then(setReciterId);
    // Do not stopReciter on unmount — keep tilawah playing in background after exit.
  }, []);

  useEffect(() => {
    if (!open) {
      setDownloaded(false);
      setPlaying(false);
      setProgress(0);
      setNote('');
      return;
    }
    let cancelled = false;
    void reciterIsDownloaded(open.n, reciterId).then((ready) => {
      if (!cancelled) setDownloaded(ready);
    });
    setPlaying(reciterPlayingSurah() === open.n && reciterPlayingId() === reciterId);
    return () => {
      cancelled = true;
    };
  }, [open?.n, reciterId]);

  const openSurah = (n: number, ayah = 1) => {
    const row = quranSurah(n);
    if (!row) return;
    setOpen(row);
    setQuery('');
    void saveQuranBookmark(n, ayah).then(setBookmark);
  };

  const reciterAction = async () => {
    if (!open || busy) return;
    setNote('');
    if (playing && reciterPlayingSurah() === open.n && reciterPlayingId() === reciterId) {
      pauseReciter();
      setPlaying(false);
      return;
    }
    setBusy(true);
    try {
      if (!downloaded) {
        setProgress(0);
        await downloadReciterSurah(open.n, setProgress, reciterId);
        setDownloaded(true);
      }
      await playReciterSurah(open.n, reciterId);
      setPlaying(true);
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'تعذر تشغيل التلاوة.');
      setPlaying(false);
    } finally {
      setBusy(false);
    }
  };

  const goHome = () => {
    // Leave tilawah running in background when leaving the mushaf.
    onBack();
  };

  const goSurahs = () => {
    // Keep current surah audio while browsing the list.
    setOpen(null);
  };

  const goBackRef = useRef(() => {});
  goBackRef.current = () => {
    if (openRef.current) goSurahs();
    else goHome();
  };

  const swipeBack = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gesture) =>
        Math.abs(gesture.dx) > 18 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * SWIPE_RATIO,
      onMoveShouldSetPanResponderCapture: (_evt, gesture) =>
        Math.abs(gesture.dx) > 28 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * SWIPE_RATIO,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_evt, gesture) => {
        if (Math.abs(gesture.dx) < SWIPE_DX) return;
        goBackRef.current();
      },
    }),
  ).current;

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goBackRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const reciterLabel = () => {
    if (busy && !downloaded) {
      const pct = Math.round(progress * 100);
      return pct > 0 ? `جاري التحميل ${pct}٪` : 'جاري التحميل...';
    }
    if (busy) return 'جاري التشغيل...';
    if (playing) return 'إيقاف';
    if (downloaded) return 'استمع';
    return 'حمّل التلاوة';
  };

  const pickReciter = (id: QuranReciterId) => {
    if (id === reciterId) return;
    stopReciter();
    setPlaying(false);
    setProgress(0);
    setNote('');
    setReciterId(id);
    void saveQuranReciterId(id);
  };

  const title = open ? quranSurahLabel(open.n) : 'المصحف الشريف';
  const subtitle = open
    ? `${ayahCountLabel(open.ayahs.length)} · ${reciterName(reciterId)}`
    : '114 سورة · النص كامل بلا نت';

  return (
    <SceneShell
      english="QURAN"
      eyebrow={open ? `سورة ${open.n}` : 'كتاب الله'}
      heroLead={
        <Pressable
          accessibilityLabel={open ? 'رجوع لقائمة السور' : 'رجوع للنبض'}
          accessibilityRole="button"
          hitSlop={12}
          onPress={open ? goSurahs : goHome}
          style={({ pressed }) => [styles.heroBack, pressed && styles.pressed]}
        >
          <Text style={styles.heroBackText}>{open ? 'رجوع للسور' : 'رجوع للنبض'}</Text>
        </Pressable>
      }
      subtitle={subtitle}
      title={title}
      variant="archive"
    >
      {open ? (
        <View style={styles.stage} {...swipeBack.panHandlers}>
          <Pressable
            accessibilityLabel="رجوع للنبض"
            accessibilityRole="button"
            onPress={goHome}
            style={({ pressed }) => [styles.exitBar, pressed && styles.pressed]}
          >
            <Text style={styles.exitBarText}>رجوع للنبض</Text>
          </Pressable>
          <View style={styles.reciterPick}>
            {QURAN_RECITERS.map((row) => {
              const active = row.id === reciterId;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  key={row.id}
                  onPress={() => pickReciter(row.id)}
                  style={({ pressed }) => [
                    styles.reciterChip,
                    active && styles.reciterChipOn,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.reciterChipText, active && styles.reciterChipTextOn]}>{row.name}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.reciterBar}>
            <View style={styles.reciterText}>
              <Text style={styles.reciterName}>{reciterName(reciterId)}</Text>
              <Text style={styles.reciterHint}>
                {downloaded ? 'محفوظة على الجهاز · تُقرأ بلا نت' : 'مرة واحدة ثم تبقى على الجهاز'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void reciterAction()}
              style={({ pressed }) => [styles.reciterBtn, pressed && styles.pressed, busy && styles.busy]}
            >
              <Text style={styles.reciterBtnText}>{reciterLabel()}</Text>
            </Pressable>
          </View>
          {note ? <Text style={styles.note}>{note}</Text> : null}

          <View style={styles.navRow}>
            <Pressable
              accessibilityRole="button"
              disabled={open.n <= 1}
              onPress={() => openSurah(open.n - 1)}
              style={({ pressed }) => [styles.navBtn, open.n <= 1 && styles.busy, pressed && styles.pressed]}
            >
              <Text style={styles.navBtnText}>السورة السابقة</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={open.n >= 114}
              onPress={() => openSurah(open.n + 1)}
              style={({ pressed }) => [styles.navBtn, open.n >= 114 && styles.busy, pressed && styles.pressed]}
            >
              <Text style={styles.navBtnText}>السورة التالية</Text>
            </Pressable>
          </View>

          {showsBismillah(open.n) ? <Text style={styles.bismillah}>{BISMILLAH}</Text> : null}

          {open.ayahs.map((ayah, index) => {
            const n = index + 1;
            const marked = bookmark?.surah === open.n && bookmark.ayah === n;
            return (
              <Pressable
                key={`${open.n}:${n}`}
                accessibilityRole="button"
                onPress={() => void saveQuranBookmark(open.n, n).then(setBookmark)}
                style={({ pressed }) => [styles.ayahRow, marked && styles.ayahMarked, pressed && styles.pressed]}
              >
                {/* Nested Text breaks some ayahs with pause marks on iOS — keep number as sibling. */}
                <Text style={styles.ayahText} maxFontSizeMultiplier={1.35}>
                  {ayah}
                </Text>
                <Text style={styles.ayahNum} maxFontSizeMultiplier={1.2}>
                  {`﴿${n}﴾`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.stage} {...swipeBack.panHandlers}>
          <Pressable
            accessibilityLabel="رجوع للنبض"
            accessibilityRole="button"
            onPress={goHome}
            style={({ pressed }) => [styles.exitBar, pressed && styles.pressed]}
          >
            <Text style={styles.exitBarText}>رجوع للنبض</Text>
          </Pressable>
          {bookmark ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => openSurah(bookmark.surah, bookmark.ayah)}
              style={({ pressed }) => [styles.continueBox, pressed && styles.pressed]}
            >
              <Text style={styles.continueKicker}>أكمل القراءة</Text>
              <Text style={styles.continueTitle}>
                {quranSurahLabel(bookmark.surah)} · آية {bookmark.ayah}
              </Text>
            </Pressable>
          ) : null}

          <TextInput
            onChangeText={setQuery}
            placeholder="ابحث باسم السورة أو رقمها"
            placeholderTextColor={p.textMuted}
            style={styles.search}
            textAlign="right"
            value={query}
          />

          {rows.map((row) => (
            <Pressable
              key={row.n}
              accessibilityRole="button"
              onPress={() => openSurah(row.n)}
              style={({ pressed }) => [styles.surahRow, pressed && styles.pressed]}
            >
              <View style={styles.surahIndex}>
                <Text style={styles.surahIndexText}>{row.n}</Text>
              </View>
              <View style={styles.surahText}>
                <Text style={styles.surahName}>{quranSurahLabel(row.n)}</Text>
                <Text style={styles.surahMeta}>{ayahCountLabel(row.ayahs.length)}</Text>
              </View>
              <Text style={styles.surahGo}>اقرأ</Text>
            </Pressable>
          ))}
        </View>
      )}
    </SceneShell>
  );
}

function quranStyles(p: ThemePalette) {
  return {
    stage: {
      gap: spacing.sm,
    },
    heroBack: {
      alignSelf: 'flex-end' as const,
      backgroundColor: 'rgba(245,237,214,0.16)',
      borderColor: 'rgba(232,213,168,0.45)',
      borderRadius: 14,
      borderWidth: 1,
      minHeight: 44,
      justifyContent: 'center' as const,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
    },
    heroBackText: {
      color: 'rgba(245,237,214,0.98)',
      fontSize: 16,
      fontWeight: '800' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    exitBar: {
      alignItems: 'center' as const,
      backgroundColor: p.green,
      borderRadius: 16,
      minHeight: 48,
      justifyContent: 'center' as const,
      paddingHorizontal: spacing.md,
      paddingVertical: 14,
    },
    exitBarText: {
      color: p.creamLift,
      fontSize: 16,
      fontWeight: '800' as const,
      textAlign: 'center' as const,
      writingDirection: 'rtl' as const,
    },
    continueBox: {
      backgroundColor: p.creamLift,
      borderColor: 'rgba(196,163,90,0.45)',
      borderRadius: 18,
      borderWidth: 1,
      gap: 2,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    continueKicker: {
      color: p.gold,
      fontSize: 12,
      fontWeight: '800' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    continueTitle: {
      color: p.green,
      fontSize: 16,
      fontWeight: '800' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    search: {
      backgroundColor: p.creamLift,
      borderColor: p.border,
      borderRadius: 14,
      borderWidth: 1,
      color: p.ink,
      fontSize: 15,
      fontWeight: '700' as const,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
      writingDirection: 'rtl' as const,
    },
    surahRow: {
      alignItems: 'center' as const,
      backgroundColor: p.creamLift,
      borderColor: 'rgba(196,163,90,0.28)',
      borderRadius: 16,
      borderWidth: 1,
      flexDirection: 'row-reverse' as const,
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: 12,
    },
    surahIndex: {
      alignItems: 'center' as const,
      backgroundColor: 'rgba(23,63,53,0.08)',
      borderRadius: 12,
      height: 36,
      justifyContent: 'center' as const,
      width: 36,
    },
    surahIndexText: {
      color: p.green,
      fontSize: 13,
      fontWeight: '800' as const,
    },
    surahText: {
      flex: 1,
      gap: 2,
    },
    surahName: {
      color: p.ink,
      fontSize: typography.body,
      fontWeight: '800' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    surahMeta: {
      color: p.textMuted,
      fontSize: typography.caption,
      fontWeight: '700' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    surahGo: {
      color: p.gold,
      fontSize: 12,
      fontWeight: '800' as const,
      writingDirection: 'rtl' as const,
    },
    reciterPick: {
      flexDirection: 'row-reverse' as const,
      gap: spacing.sm,
    },
    reciterChip: {
      backgroundColor: p.creamLift,
      borderColor: 'rgba(196,163,90,0.35)',
      borderRadius: 14,
      borderWidth: 1,
      flex: 1,
      minHeight: 44,
      justifyContent: 'center' as const,
      paddingHorizontal: spacing.sm,
      paddingVertical: 10,
    },
    reciterChipOn: {
      backgroundColor: p.green,
      borderColor: p.green,
    },
    reciterChipText: {
      color: p.green,
      fontSize: 13,
      fontWeight: '800' as const,
      textAlign: 'center' as const,
      writingDirection: 'rtl' as const,
    },
    reciterChipTextOn: {
      color: p.creamLift,
    },
    reciterBar: {
      alignItems: 'center' as const,
      backgroundColor: p.creamLift,
      borderColor: 'rgba(196,163,90,0.4)',
      borderRadius: 18,
      borderWidth: 1,
      flexDirection: 'row-reverse' as const,
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    reciterText: {
      flex: 1,
      gap: 2,
    },
    reciterName: {
      color: p.green,
      fontSize: 15,
      fontWeight: '800' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    reciterHint: {
      color: p.textMuted,
      fontSize: 12,
      fontWeight: '700' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    reciterBtn: {
      backgroundColor: p.greenDeep,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    reciterBtnText: {
      color: p.creamLift,
      fontSize: 13,
      fontWeight: '800' as const,
      writingDirection: 'rtl' as const,
    },
    note: {
      color: p.condolence,
      fontSize: 13,
      fontWeight: '700' as const,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    navRow: {
      flexDirection: 'row-reverse' as const,
      gap: spacing.sm,
    },
    navBtn: {
      backgroundColor: 'rgba(23,63,53,0.08)',
      borderRadius: 12,
      flex: 1,
      paddingVertical: 10,
    },
    navBtnText: {
      color: p.green,
      fontSize: 13,
      fontWeight: '800' as const,
      textAlign: 'center' as const,
      writingDirection: 'rtl' as const,
    },
    bismillah: {
      color: p.green,
      fontSize: 20,
      fontWeight: '700' as const,
      lineHeight: 36,
      paddingVertical: spacing.sm,
      textAlign: 'center' as const,
      writingDirection: 'rtl' as const,
    },
    ayahRow: {
      backgroundColor: p.creamLift,
      borderRadius: 14,
      gap: 6,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    ayahMarked: {
      borderColor: 'rgba(196,163,90,0.55)',
      borderWidth: 1,
    },
    ayahText: {
      color: p.ink,
      fontSize: 22,
      fontWeight: '600' as const,
      lineHeight: 48,
      textAlign: 'right' as const,
      writingDirection: 'rtl' as const,
    },
    ayahNum: {
      alignSelf: 'flex-start' as const,
      color: p.gold,
      fontSize: 14,
      fontWeight: '800' as const,
      lineHeight: 22,
      textAlign: 'left' as const,
      writingDirection: 'rtl' as const,
    },
    pressed: {
      opacity: 0.72,
    },
    busy: {
      opacity: 0.45,
    },
  };
}
