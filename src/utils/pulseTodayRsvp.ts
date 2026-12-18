import type { FamilyEvent } from '../types';
import { isFinjalEventType, normalizeMobileEventType } from './eventRequestMessage';
import { daysFromEventDay, isFamilyEventPubliclyVisible } from './eventVisibility';
import { formatPulseOccasionHeadline } from './pulseOccasionHost';
import { pulseNameBlockedFromTicker } from './pulseNotices';

const TODAY_RSVP_TYPES = new Set([
  'feast',
  'gathering',
  'family_meetup',
  'dinner',
  'lunch',
  'general',
  'finjal_asr',
  'finjal_isha',
  'finjal_hawlna',
  'wedding',
  'contract',
  'graduation',
  'promotion',
  'retirement',
  'aqiqa',
]);

function isTodayRsvpType(type?: string | null) {
  const t = normalizeMobileEventType(type);
  return isFinjalEventType(t) || TODAY_RSVP_TYPES.has(t);
}

export type OccasionRsvpYes = {
  names: string[];
  count: number;
};

function firstNameToken(value?: string | null) {
  const raw = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!raw) return '';
  return (raw.split(/\s+/)[0] || '').trim();
}

export function visibleRsvpName(value?: string | null) {
  const name = firstNameToken(value);
  if (!name || pulseNameBlockedFromTicker(name) || pulseNameBlockedFromTicker(String(value || ''))) {
    return '';
  }
  return name;
}

/** Gathering / ceremony / finjal that is happening today (or still open). */
export function isTodayRsvpOccasion(event: FamilyEvent, now: Date = new Date()) {
  if (!isTodayRsvpType(event.type)) return false;
  if (!isFamilyEventPubliclyVisible(event, now)) return false;
  if (isFinjalEventType(event.type)) return true;
  return daysFromEventDay(event, now) === 0;
}

export function listTodayRsvpOccasions(events: FamilyEvent[], now: Date = new Date()) {
  return (events || []).filter((event) => isTodayRsvpOccasion(event, now));
}

export function rsvpYesCountLabel(n: number) {
  const count = Math.max(0, Math.trunc(n));
  if (count <= 0) return 'ما سجّل أحد بعد';
  if (count === 1) return 'حاضر واحد';
  if (count === 2) return 'حاضران';
  if (count >= 3 && count <= 10) return `${count} حاضرون`;
  return `${count} حاضر`;
}

export function formatRsvpYesNames(names: string[], limit = 6) {
  const visible: string[] = [];
  for (const raw of names || []) {
    const name = visibleRsvpName(raw);
    if (!name || visible.includes(name)) continue;
    visible.push(name);
  }
  if (!visible.length) return '';
  const shown = visible.slice(0, limit);
  const extra = visible.length - shown.length;
  const line = shown.join(' · ');
  return extra > 0 ? `${line} وغيرهم` : line;
}

export function occasionHeadline(event: FamilyEvent) {
  // Full host name (ابو هيثم), not first token — first token turned «عند ابو هيثم» into «عند».
  return formatPulseOccasionHeadline(event) || 'المناسبة';
}
