import { useEffect, useMemo, useState } from 'react';
import { AppState, ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { spacing, type ThemePalette } from '../theme';
import { useThemePalette } from '../theme/ThemeContext';
import type { PulseBoardNotice } from '../utils/pulseNotices';
import {
  formatPulseNotice,
  pickPulseTickerItems,
  pulseHourSlot,
  pulseTickerKindLabel,
} from '../utils/pulseNotices';
import type { PulseLiveModel } from '../utils/pulseFocus';
import {
  pulseAffinityCaption,
  pulseAffinitySnap,
  type PulseAffinitySnap,
} from '../utils/pulseAffinity';
import type { OccasionMotif } from '../utils/pulseOccasionTheme';
import { occasionMark, resolveOccasionTheme, resolveSchoolBreakTheme } from '../utils/pulseOccasionTheme';
import { daysWord, riyadhYmd } from '../utils/pulseSeason';
import { resolveSchoolPulse, schoolPulseA11y } from '../utils/pulseSchoolCalendar';
import { pulsePrayerA11y, resolveNextPrayer } from '../utils/pulsePrayer';
import {
  resolveWeatherSky,
  weatherSkyAssetKey,
} from '../utils/pulseSky';
import {
  pulseAffinityCircles,
  pulseStatCirclesA11y,
  pulseWorkCircles,
  pulseWorkSnap,
  type PulseStatCircle,
  type PulseWorkSnap,
} from '../utils/pulseStatCircles';

const SKY = {
  nightClear: require('../../assets/pulse/pulse-sky-night-clear.jpg'),
  nightCloudy: require('../../assets/pulse/pulse-sky-night-cloudy.jpg'),
  nightRain: require('../../assets/pulse/pulse-sky-night-rain.jpg'),
  dayClear: require('../../assets/pulse/pulse-sky-day-clear.jpg'),
  dayCloudy: require('../../assets/pulse/pulse-sky-day-cloudy.jpg'),
  dayRain: require('../../assets/pulse/pulse-sky-rain.jpg'),
} as const;

const FLAG_SA = require('../../assets/pulse/pulse-flag-sa.png');
const TILE_HEIGHT = 156;
const STAT_CIRCLE = 52;

export type PulseBoardPart = 'presence' | 'affinity' | 'tiles' | 'notices';

const ALL_PULSE_PARTS: PulseBoardPart[] = ['presence', 'affinity', 'tiles', 'notices'];

type PulseLiveBoardProps = {
  model: PulseLiveModel;
  /** Active spouse affinity — same counts as web tree stats. */
  affinity?: PulseAffinitySnap | null;
  /** Family work-status percents of living — same as Branches hero. */
  workStatus?: PulseWorkSnap | null;
  /** Which blocks to render (default: all). Lets Home split live presence above personal sections. */
  parts?: PulseBoardPart[];
  notices?: PulseBoardNotice[];
  delegates?: PulseBoardNotice[];
  tone?: 'hero' | 'stage';
  onOpenQuran?: () => void;
};

function presenceLabel(online: number | null) {
  if (online == null) return 'المتواجدون';
  if (online <= 0) return 'لا أحد الآن';
  if (online === 1) return 'متواجد الآن';
  if (online === 2) return 'متواجدان الآن';
  return 'متواجدون الآن';
}

function presenceValue(online: number | null) {
  if (online == null) return '—';
  if (online <= 0) return '٠';
  return String(online);
}

function useRotatingIndex(length: number, ms = 8000) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex(0);
    if (length <= 1) return undefined;
    const id = setInterval(() => {
      setIndex((prev) => (prev + 1) % length);
    }, ms);
    return () => clearInterval(id);
  }, [length, ms]);
  return length ? index % length : 0;
}

function usePulseStyles() {
  const p = useThemePalette();
  return useMemo(() => pulseStyles(p), [p]);
}

function WeatherCard({ model }: { model: PulseLiveModel }) {
  const styles = usePulseStyles();
  const weather = model.weather;
  const sky = resolveWeatherSky(weather?.code ?? null, weather?.isDay ?? null);
  const source = SKY[weatherSkyAssetKey(sky.kind, sky.isNight)];
  const temp = weather?.tempC != null ? `${Math.round(weather.tempC)}°` : '—';
  const caption = [weather?.conditionLabel, weather?.placeLabel].filter(Boolean).join(' · ');
  return (
    <ImageBackground
      accessibilityLabel={`${temp} ${caption || 'الجو'}`}
      imageStyle={styles.cover}
      resizeMode="cover"
      source={source}
      style={[styles.tile, { backgroundColor: sky.from }]}
    >
      <View style={[styles.scrim, sky.isNight || sky.kind === 'rain' ? styles.scrimDark : styles.scrimLight]}>
        <Text numberOfLines={1} style={[styles.weatherTemp, { color: sky.text }]}>
          {temp}
        </Text>
        <Text numberOfLines={2} style={[styles.weatherCaption, { color: sky.muted }]}>
          {caption || 'الجو'}
        </Text>
      </View>
    </ImageBackground>
  );
}

function occasionSource(motif: OccasionMotif) {
  if (motif === 'national_flag') return FLAG_SA;
  if (motif === 'ramadan') return SKY.nightClear;
  return null;
}

function QuranCard({ onPress }: { onPress: () => void }) {
  const styles = usePulseStyles();
  return (
    <Pressable
      accessibilityLabel="المصحف، 114 سورة كاملة بلا نت"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.quranPress, pressed && styles.quranPressed]}
    >
      <LinearGradient
        colors={['#1A3328', '#0C231E']}
        end={{ x: 0.15, y: 1 }}
        start={{ x: 0.9, y: 0 }}
        style={styles.schoolPlaque}
      >
        <Text style={[styles.schoolEyebrow, { color: 'rgba(232,213,168,0.86)' }]}>المصحف</Text>
        <Text numberOfLines={1} style={[styles.schoolKicker, { color: '#FFF8EC' }]}>
          114 سورة
        </Text>
        <Text numberOfLines={1} style={[styles.schoolCaption, { color: 'rgba(232,213,168,0.86)' }]}>
          كاملة بلا نت
        </Text>
        <Text numberOfLines={1} style={[styles.schoolDays, { color: '#FFF8EC' }]}>
          اقرأ
        </Text>
      </LinearGradient>
    </Pressable>
  );
}

function SchoolBreakCard({
  city,
  day,
  hourSlot,
}: {
  city?: string | null;
  day: string;
  hourSlot: number;
}) {
  const styles = usePulseStyles();
  const snap = useMemo(() => resolveSchoolPulse(new Date(), city), [city, day, hourSlot]);
  const theme = resolveSchoolBreakTheme(snap?.phase ?? 'school');
  const kicker = snap?.kicker || 'الدراسة والعطل';
  const caption = snap?.caption || '';
  const days = snap?.daysLabel || '';
  return (
    <LinearGradient
      accessibilityLabel={schoolPulseA11y(snap)}
      colors={[theme.from, theme.to]}
      end={{ x: 0.15, y: 1 }}
      start={{ x: 0.9, y: 0 }}
      style={styles.schoolPlaque}
    >
      <Text style={[styles.schoolEyebrow, { color: theme.muted }]}>الدراسة والعطل</Text>
      <Text numberOfLines={2} style={[styles.schoolKicker, { color: theme.text }]}>
        {kicker}
      </Text>
      {caption ? (
        <Text numberOfLines={1} style={[styles.schoolCaption, { color: theme.muted }]}>
          {caption}
        </Text>
      ) : null}
      {days ? (
        <Text numberOfLines={1} style={[styles.schoolDays, { color: theme.text }]}>
          {days}
        </Text>
      ) : null}
    </LinearGradient>
  );
}

function PrayerCard({
  city,
  day,
  hourSlot,
  tick,
}: {
  city?: string | null;
  day: string;
  hourSlot: number;
  tick: number;
}) {
  const styles = usePulseStyles();
  const snap = useMemo(() => resolveNextPrayer(new Date(), city), [city, day, hourSlot, tick]);
  const remain =
    snap && snap.remainMinutes <= 0 ? 'حان الوقت' : snap ? `بعد ${snap.remainLabel}` : '';
  return (
    <LinearGradient
      accessibilityLabel={pulsePrayerA11y(snap)}
      colors={['#0E2A24', '#173F35']}
      end={{ x: 0.15, y: 1 }}
      start={{ x: 0.9, y: 0 }}
      style={styles.schoolPlaque}
    >
      <Text style={[styles.schoolEyebrow, { color: 'rgba(232,213,168,0.86)' }]}>الصلاة</Text>
      <Text numberOfLines={1} style={[styles.schoolKicker, { color: '#FFF8EC' }]}>
        {snap?.name || '—'}
      </Text>
      {snap?.clock ? (
        <Text numberOfLines={1} style={[styles.schoolDays, { color: '#FFF8EC' }]}>
          {snap.clock}
        </Text>
      ) : null}
      {remain ? (
        <Text numberOfLines={1} style={[styles.schoolCaption, { color: 'rgba(232,213,168,0.86)' }]}>
          {remain}
        </Text>
      ) : null}
    </LinearGradient>
  );
}

function CountdownCard({ model }: { model: PulseLiveModel }) {
  const styles = usePulseStyles();
  const row = model.season.countdown;
  const theme = resolveOccasionTheme(row?.id);
  const photo = occasionSource(theme.motif);
  const mark = photo ? '' : occasionMark(theme.motif);
  const kicker = row ? (row.days <= 0 ? row.label : `متبقي على ${row.label}`) : '';
  const days = row ? (row.days <= 0 ? 'اليوم' : daysWord(row.days)) : '';
  const copy = (
    <>
      {mark ? <Text style={styles.mark}>{mark}</Text> : null}
      <Text numberOfLines={2} style={[styles.countdownKicker, { color: photo ? '#F3EBD9' : theme.muted }]}>
        {kicker || '—'}
      </Text>
      {days ? (
        <Text numberOfLines={1} style={[styles.countdownDays, { color: photo ? '#FFF8EC' : theme.text }]}>
          {days}
        </Text>
      ) : null}
    </>
  );
  if (photo) {
    return (
      <ImageBackground
        imageStyle={styles.cover}
        resizeMode="cover"
        source={photo}
        style={[styles.tile, styles.tileCenter, { backgroundColor: theme.from }]}
      >
        <View style={[styles.scrim, styles.scrimDark]}>{copy}</View>
      </ImageBackground>
    );
  }
  return (
    <LinearGradient
      colors={[theme.from, theme.to]}
      end={{ x: 0.15, y: 1 }}
      start={{ x: 0.9, y: 0 }}
      style={[styles.tile, styles.tileCenter]}
    >
      <View style={styles.scrim}>{copy}</View>
    </LinearGradient>
  );
}

function StatCircle({
  item,
  styles,
}: {
  item: PulseStatCircle;
  styles: ReturnType<typeof usePulseStyles>;
}) {
  return (
    <View style={styles.statCircleWrap}>
      <View style={styles.statCircle}>
        <Text style={styles.statCirclePct}>{item.percent}٪</Text>
      </View>
      <Text style={styles.statCircleLabel}>{item.label}</Text>
    </View>
  );
}

function StatCircleGroup({
  title,
  circles,
  styles,
}: {
  title: string;
  circles: PulseStatCircle[];
  styles: ReturnType<typeof usePulseStyles>;
}) {
  if (!circles.length) return null;
  return (
    <View
      accessibilityLabel={pulseStatCirclesA11y(title, circles)}
      accessibilityRole="summary"
      style={styles.statGroup}
    >
      <Text style={styles.statGroupTitle}>{title}</Text>
      <View style={styles.statCircleRow}>
        {circles.map((item) => (
          <StatCircle key={item.key} item={item} styles={styles} />
        ))}
      </View>
    </View>
  );
}

export function PulseLiveBoard({
  model,
  affinity = null,
  workStatus = null,
  parts = ALL_PULSE_PARTS,
  notices = [],
  delegates = [],
  tone = 'hero',
  onOpenQuran,
}: PulseLiveBoardProps) {
  const p = useThemePalette();
  const styles = usePulseStyles();
  const show = useMemo(() => new Set(parts.length ? parts : ALL_PULSE_PARTS), [parts]);
  const [clock, setClock] = useState(() => ({
    hourSlot: pulseHourSlot(),
    day: riyadhYmd(),
    tick: Date.now(),
  }));
  useEffect(() => {
    const bump = () => {
      setClock({ hourSlot: pulseHourSlot(), day: riyadhYmd(), tick: Date.now() });
    };
    const id = setInterval(bump, 30 * 1000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') bump();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);
  const hourSlot = clock.hourSlot;
  const ticker = useMemo(
    () => pickPulseTickerItems({ notices, delegates, now: Date.now() }),
    [notices, delegates, hourSlot],
  );
  const rotateMs = ticker.length === 1 && ticker[0]?.kind === 'dua' ? 60 * 60 * 1000 : 8000;
  const tickerIndex = useRotatingIndex(ticker.length, rotateMs);
  const current = ticker[tickerIndex];
  const tickerText = current ? formatPulseNotice(current) : '';
  const tickerKind = current && tickerText ? pulseTickerKindLabel(current.kind) : '';
  const online = model.online;
  const affinitySnap = pulseAffinitySnap(affinity);
  const affinityCircles = pulseAffinityCircles(affinitySnap);
  const affinityCaption = pulseAffinityCaption(affinitySnap);
  const workSnap = pulseWorkSnap(workStatus);
  const workCircles = pulseWorkCircles(workSnap);
  const showStatCircles =
    show.has('affinity') && (affinityCircles.length > 0 || workCircles.length > 0);

  const body = (
    <>
      {show.has('presence') ? (
        <LinearGradient
          accessibilityLabel={`${presenceLabel(online)} ${presenceValue(online)}`}
          colors={[p.greenMid, p.greenDeep]}
          end={{ x: 0.2, y: 1 }}
          start={{ x: 0.8, y: 0 }}
          style={styles.presenceBand}
        >
          <Text style={styles.presenceCaption}>{presenceLabel(online)}</Text>
          <Text style={styles.presenceValue}>{presenceValue(online)}</Text>
        </LinearGradient>
      ) : null}
      {onOpenQuran && show.has('presence') ? <QuranCard onPress={onOpenQuran} /> : null}
      {showStatCircles ? (
        <View style={styles.statCirclesBlock}>
          <StatCircleGroup title="المصاهرة" circles={affinityCircles} styles={styles} />
          {affinityCaption && affinityCircles.length ? (
            <Text style={styles.statCaption}>{affinityCaption}</Text>
          ) : null}
          <StatCircleGroup title="الموظفون" circles={workCircles} styles={styles} />
        </View>
      ) : null}
      {show.has('tiles') ? (
        <>
          <SchoolBreakCard city={model.weather?.placeLabel} day={clock.day} hourSlot={hourSlot} />
          <PrayerCard
            city={model.weather?.placeLabel}
            day={clock.day}
            hourSlot={hourSlot}
            tick={clock.tick}
          />
          <View style={styles.tiles}>
            <WeatherCard model={model} />
            <CountdownCard model={model} />
          </View>
        </>
      ) : null}
      {show.has('notices') && tickerText ? (
        <LinearGradient
          colors={[p.greenMid, p.greenDeep]}
          end={{ x: 0.15, y: 1 }}
          start={{ x: 0.85, y: 0 }}
          style={styles.notice}
        >
          <Text style={styles.noticeText}>{tickerText}</Text>
          {tickerKind ? <Text style={styles.noticeKind}>{tickerKind}</Text> : null}
        </LinearGradient>
      ) : null}
    </>
  );

  if (tone === 'stage') {
    return <View style={styles.stage}>{body}</View>;
  }

  return <View style={styles.wrap}>{body}</View>;
}

function pulseStyles(p: ThemePalette) {
  return StyleSheet.create({
    wrap: {
      alignItems: 'center',
      gap: spacing.md,
      paddingBottom: spacing.md,
      paddingTop: spacing.sm,
    },
    stage: {
      alignItems: 'center',
      gap: spacing.md,
      justifyContent: 'flex-start',
      paddingVertical: spacing.sm,
    },
    notice: {
      alignSelf: 'stretch',
      borderColor: 'rgba(196,163,90,0.72)',
      borderRadius: 18,
      borderWidth: 1,
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    noticeText: {
      color: p.creamLift,
      fontSize: 16,
      fontWeight: '700',
      lineHeight: 26,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    noticeKind: {
      color: p.goldSoft,
      fontSize: 12,
      fontWeight: '800',
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    quranPress: {
      alignSelf: 'stretch',
    },
    quranPressed: {
      opacity: 0.84,
    },
    schoolPlaque: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderColor: 'rgba(196,163,90,0.72)',
      borderRadius: 18,
      borderWidth: 1,
      gap: 4,
      justifyContent: 'center',
      minHeight: 108,
      paddingHorizontal: 16,
      paddingVertical: 16,
    },
    schoolEyebrow: {
      fontSize: 12,
      fontWeight: '800',
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    schoolKicker: {
      fontSize: 15,
      fontWeight: '700',
      lineHeight: 22,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    schoolCaption: {
      fontSize: 13,
      fontWeight: '700',
      lineHeight: 20,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    schoolDays: {
      fontSize: 28,
      fontWeight: '800',
      lineHeight: 34,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    tiles: {
      alignSelf: 'stretch',
      flexDirection: 'row-reverse',
      gap: 10,
      height: TILE_HEIGHT,
    },
    tile: {
      borderColor: 'rgba(196,163,90,0.35)',
      borderRadius: 18,
      borderWidth: 1,
      flex: 1,
      height: TILE_HEIGHT,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    tileCenter: {
      justifyContent: 'center',
    },
    cover: {
      borderRadius: 17,
      height: TILE_HEIGHT,
      width: '100%',
    },
    scrim: {
      alignItems: 'center',
      flex: 1,
      gap: 4,
      justifyContent: 'center',
      paddingHorizontal: 10,
      paddingVertical: 12,
    },
    scrimDark: {
      backgroundColor: 'rgba(8,16,14,0.38)',
    },
    scrimLight: {
      backgroundColor: 'rgba(255,248,236,0.22)',
    },
    mark: {
      fontSize: 28,
      lineHeight: 34,
      textAlign: 'center',
    },
    weatherTemp: {
      fontSize: 32,
      fontWeight: '800',
      lineHeight: 38,
      textAlign: 'center',
    },
    weatherCaption: {
      fontSize: 12,
      fontWeight: '700',
      lineHeight: 18,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    countdownKicker: {
      fontSize: 12,
      fontWeight: '700',
      lineHeight: 18,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    countdownDays: {
      fontSize: 20,
      fontWeight: '800',
      lineHeight: 26,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    presenceBand: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderColor: 'rgba(196,163,90,0.72)',
      borderRadius: 18,
      borderWidth: 1,
      gap: 4,
      minHeight: 108,
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingVertical: 18,
    },
    presenceValue: {
      color: p.goldSoft,
      fontSize: 36,
      fontWeight: '800',
      lineHeight: 44,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    presenceCaption: {
      color: p.cream,
      fontSize: 14,
      fontWeight: '700',
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    statCirclesBlock: {
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: 10,
    },
    statGroup: {
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: 6,
    },
    statGroupTitle: {
      color: p.greenMid,
      fontSize: 12,
      fontWeight: '800',
      opacity: 0.88,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    statCircleRow: {
      flexDirection: 'row-reverse',
      flexWrap: 'wrap',
      gap: 10,
      justifyContent: 'center',
    },
    statCircleWrap: {
      alignItems: 'center',
      gap: 4,
      width: STAT_CIRCLE + 8,
    },
    statCircle: {
      alignItems: 'center',
      backgroundColor: 'rgba(196,163,90,0.12)',
      borderColor: 'rgba(196,163,90,0.55)',
      borderRadius: STAT_CIRCLE / 2,
      borderWidth: 1.5,
      height: STAT_CIRCLE,
      justifyContent: 'center',
      width: STAT_CIRCLE,
    },
    statCirclePct: {
      color: p.green,
      fontSize: 13,
      fontWeight: '800',
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    statCircleLabel: {
      color: p.greenMid,
      fontSize: 11,
      fontWeight: '700',
      textAlign: 'center',
      writingDirection: 'rtl',
    },
    statCaption: {
      color: p.greenMid,
      fontSize: 11,
      fontWeight: '700',
      opacity: 0.75,
      textAlign: 'center',
      writingDirection: 'rtl',
    },
  });
}
