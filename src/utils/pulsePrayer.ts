/**
 * Next prayer for Pulse — same Umm al-Qura slots as the widget,
 * same city coordinates as the weather plaque.
 */

import { upcomingPrayerSlots, type PrayerSlot } from '../services/prayerTimes';
import { resolveWeatherPlace } from './pulseWeatherPlace';

const RIYADH = 'Asia/Riyadh';
const DUE_GRACE_MS = 45 * 1000;

export type PulsePrayerSnap = {
  key: PrayerSlot['key'];
  name: string;
  clock: string;
  remainMinutes: number;
  remainLabel: string;
  placeLabel: string;
};

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function clockInRiyadh(at: Date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: RIYADH,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(at);
  const hour = parts.find((part) => part.type === 'hour')?.value;
  const minute = parts.find((part) => part.type === 'minute')?.value;
  if (hour && minute) return `${hour}:${minute}`;
  return `${pad2(at.getHours())}:${pad2(at.getMinutes())}`;
}

export function remainPrayerPhrase(minutes: number): string {
  const n = Math.max(0, Math.trunc(minutes));
  if (n <= 0) return 'حان الوقت';
  if (n === 1) return 'دقيقة';
  if (n === 2) return 'دقيقتان';
  if (n >= 3 && n <= 10) return `${n} دقائق`;
  if (n < 60) return `${n} دقيقة`;
  const hours = Math.floor(n / 60);
  const mins = n % 60;
  if (mins === 0) {
    if (hours === 1) return 'ساعة';
    if (hours === 2) return 'ساعتان';
    if (hours >= 3 && hours <= 10) return `${hours} ساعات`;
    return `${hours} ساعة`;
  }
  const hourPart =
    hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتان' : hours <= 10 ? `${hours} ساعات` : `${hours} ساعة`;
  const minPart = remainPrayerPhrase(mins);
  return `${hourPart} و${minPart}`;
}

export function pulsePrayerA11y(snap: PulsePrayerSnap | null) {
  if (!snap) return 'الصلاة';
  if (snap.remainMinutes <= 0) return `الصلاة ${snap.name} حان الوقت`;
  return `الصلاة ${snap.name} ${snap.clock} بعد ${snap.remainLabel}`;
}

export function resolveNextPrayer(now: Date = new Date(), city?: string | null): PulsePrayerSnap | null {
  const place = resolveWeatherPlace(city);
  const slots = upcomingPrayerSlots(now, 2, {
    latitude: place.lat,
    longitude: place.lon,
  });
  const due = slots.find((slot) => slot.time.getTime() + DUE_GRACE_MS >= now.getTime());
  if (!due) return null;
  const remainMinutes = Math.max(0, Math.round((due.time.getTime() - now.getTime()) / 60000));
  return {
    key: due.key,
    name: due.name,
    clock: clockInRiyadh(due.time),
    remainMinutes,
    remainLabel: remainPrayerPhrase(remainMinutes),
    placeLabel: place.label,
  };
}
