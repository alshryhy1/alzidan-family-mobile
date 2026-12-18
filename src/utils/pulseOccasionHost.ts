import type { FamilyEvent } from '../types';
import {
  eventFamilyOf,
  findMobileEventType,
  isFinjalEventType,
  normalizeMobileEventType,
} from './eventRequestMessage';
import { eventTypeArabicLabel } from './eventTypeLabels';

/**
 * Host / subject name for Pulse and occasion cards.
 * Keeps full names (ابو هيثم) and strips a leading «عند» if typed into the name field.
 */
export function normalizeOccasionHost(raw?: string | null): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(عند|فى|في)\s+/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Invitation / majlis types where the person is the host: «عند فلان». */
const HOST_INDA_TYPES = new Set([
  'feast',
  'gathering',
  'family_meetup',
  'dinner',
  'lunch',
  'general',
  'finjal_asr',
  'finjal_isha',
  'finjal_hawlna',
]);

export function occasionPersonUsesInda(type?: string | null): boolean {
  const key = normalizeMobileEventType(type);
  if (isFinjalEventType(key)) return true;
  return HOST_INDA_TYPES.has(key);
}

/** Specific type label — never the coarse «دعوة/فرح» badge alone. */
export function occasionTypeLabel(
  event: Pick<FamilyEvent, 'title' | 'categoryLabel' | 'type'> & { type?: string | null },
): string {
  const fromType = eventTypeArabicLabel(event.type);
  const title = String(event.title || '').trim();
  if (title) return title;
  if (fromType && fromType !== 'مناسبة عامة') return fromType;
  const meta = findMobileEventType(String(event.type || ''));
  if (meta?.label) return meta.label;
  return String(event.categoryLabel || '').trim() || 'مناسبة';
}

/**
 * Person line by type family:
 * - دعوات/فنجال: «عند ابو هيثم»
 * - زواج/تخرج/مولود/صحة/وفاة: الاسم كما هو بلا «عند»
 */
export function formatOccasionPersonPhrase(
  event: Pick<FamilyEvent, 'person' | 'type'> & { type?: string | null },
): string {
  const name = normalizeOccasionHost(event.person);
  if (!name) return '';
  const family = eventFamilyOf(String(event.type || ''));
  if (family === 'death' || family === 'health' || family === 'news') return name;
  if (occasionPersonUsesInda(event.type)) return `عند ${name}`;
  return name;
}

/** @deprecated use formatOccasionPersonPhrase — kept for call sites that only pass a raw name. */
export function formatOccasionHostPhrase(raw?: string | null): string {
  const host = normalizeOccasionHost(raw);
  return host ? `عند ${host}` : '';
}

/**
 * One Pulse / visit line for every type:
 * «فنجال بعد صلاة العشاء · عند ابو هيثم»
 * «حفل زواج · محمد»
 * «مولود جديد · سعد»
 * «مريض · فهد»
 */
export function formatPulseOccasionHeadline(
  event: Pick<FamilyEvent, 'title' | 'categoryLabel' | 'person'> & { type?: string | null },
): string {
  const kind = occasionTypeLabel(event);
  const person = formatOccasionPersonPhrase(event);
  return person ? `${kind} · ${person}` : kind;
}

/** Card rows for «منذ آخر زيارة» — same wording as Pulse headlines. */
export function formatSinceVisitOccasionCopy(
  event: Pick<FamilyEvent, 'title' | 'categoryLabel' | 'person' | 'type'>,
): { title: string; subtitle: string } {
  const family = eventFamilyOf(String(event.type || ''));
  const person = normalizeOccasionHost(event.person);
  if (family === 'death') {
    return { title: 'عزاء', subtitle: person || occasionTypeLabel(event) };
  }
  if (family === 'health') {
    return { title: 'اطمئنان', subtitle: person || occasionTypeLabel(event) };
  }
  return {
    title: occasionTypeLabel(event),
    subtitle: formatOccasionPersonPhrase(event),
  };
}
