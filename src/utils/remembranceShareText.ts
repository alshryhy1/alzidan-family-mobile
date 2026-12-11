import type { TodayRemembrance } from './todayRemembrance';

function cleanLine(value?: string | null) {
  return String(value || '')
    .replace(/\*\*/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function remembranceShareLabel(kind: TodayRemembrance['kind']) {
  return kind === 'death' ? 'شارك' : 'واتساب';
}

export function buildRemembranceShareCard(row: TodayRemembrance) {
  const title = cleanLine(row.title);
  const given = cleanLine(row.given);
  const lines = ['عائلة مطلق الزيدان', ''];
  if (row.kind === 'death') {
    lines.push(title || `ذكرى وفاة ${given}`);
    lines.push('اللهم ارحمه واغفر له وأسكنه فسيح جناته.');
  } else {
    lines.push(title || `اليوم ميلاد ${given}`);
    lines.push(given ? `مبروك العمر كله يا ${given}، بارك الله في عمرك.` : 'مبروك العمر كله، بارك الله في عمرك.');
  }
  lines.push('');
  lines.push('من تطبيق عائلة الزيدان');
  return lines.filter((line, index, all) => !(line === '' && all[index - 1] === '')).join('\n');
}

export function remembranceShareWhatsAppUrl(row: TodayRemembrance) {
  return `whatsapp://send?text=${encodeURIComponent(buildRemembranceShareCard(row))}`;
}
