import type { FamilyEvent } from '../types';

/**
 * Host / invitee name for Pulse cards.
 * Keeps full names (ابو هيثم) and strips a leading «عند» if the user typed it into the name field.
 */
export function normalizeOccasionHost(raw?: string | null): string {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(عند|فى|في)\s+/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** «عند ابو هيثم» — empty when no host. */
export function formatOccasionHostPhrase(raw?: string | null): string {
  const host = normalizeOccasionHost(raw);
  return host ? `عند ${host}` : '';
}

/**
 * One consistent Pulse line for occasions:
 * «فنجال بعد صلاة العشاء · عند ابو هيثم» or «دعوة · عند ابو هيثم».
 */
export function formatPulseOccasionHeadline(
  event: Pick<FamilyEvent, 'title' | 'categoryLabel' | 'person'> & { type?: string | null },
): string {
  const kind = String(event.title || event.categoryLabel || '').trim() || 'مناسبة';
  const host = formatOccasionHostPhrase(event.person);
  return host ? `${kind} · ${host}` : kind;
}
