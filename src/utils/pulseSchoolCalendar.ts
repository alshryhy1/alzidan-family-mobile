/**
 * Ministry of Education academic calendar for Pulse.
 * Two official tracks: western (Makkah / Madinah / Jeddah / Taif) and the rest of the kingdom.
 * Source: moe.gov.sa academic calendar. Extra regional days are not included.
 */

import { daysWord, riyadhYmd } from './pulseSeason';

export type SchoolRegion = 'kingdom' | 'western';

export type SchoolBreakId =
  | 'national'
  | 'autumn'
  | 'midyear'
  | 'founding'
  | 'eid_fitr'
  | 'eid_adha'
  | 'spring'
  | 'summer';

export type SchoolBreak = {
  id: SchoolBreakId;
  label: string;
  start: string;
  end: string;
};

export type SchoolYear = {
  schoolStart: string;
  summerStart: string;
  breaks: SchoolBreak[];
};

export type SchoolPulseSnap = {
  region: SchoolRegion;
  phase: 'school' | 'break';
  label: string;
  kicker: string;
  days: number;
  daysLabel: string;
};

const BREAK_LABEL: Record<SchoolBreakId, string> = {
  national: 'إجازة اليوم الوطني',
  autumn: 'إجازة الخريف',
  midyear: 'إجازة منتصف العام',
  founding: 'إجازة يوم التأسيس',
  eid_fitr: 'إجازة عيد الفطر',
  eid_adha: 'إجازة عيد الأضحى',
  spring: 'إجازة الربيع',
  summer: 'الإجازة الصيفية',
};

const WESTERN_CITY = /(مكة|مكه|جدة|جده|المدينة|المدينه|الطائف|الطايف)/;

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function ymdToUtcNoon(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map((part) => Number(part));
  return new Date(Date.UTC(y, m - 1, d, 9, 0, 0));
}

function diffDays(fromYmd: string, toYmd: string): number {
  return Math.round((ymdToUtcNoon(toYmd).getTime() - ymdToUtcNoon(fromYmd).getTime()) / 86400000);
}

function addDays(ymd: string, days: number): string {
  const at = ymdToUtcNoon(ymd);
  at.setUTCDate(at.getUTCDate() + days);
  return `${at.getUTCFullYear()}-${pad2(at.getUTCMonth() + 1)}-${pad2(at.getUTCDate())}`;
}

function brk(id: SchoolBreakId, start: string, end: string = start): SchoolBreak {
  return { id, label: BREAK_LABEL[id], start, end };
}

/** Rest of kingdom, including Hail. */
const KINGDOM_YEARS: SchoolYear[] = [
  {
    schoolStart: '2026-08-23',
    summerStart: '2027-06-24',
    breaks: [
      brk('national', '2026-09-23', '2026-09-26'),
      brk('autumn', '2026-11-20', '2026-11-28'),
      brk('midyear', '2027-01-08', '2027-01-16'),
      brk('founding', '2027-02-19', '2027-02-22'),
      brk('eid_fitr', '2027-02-26', '2027-03-13'),
      brk('eid_adha', '2027-05-07', '2027-05-22'),
    ],
  },
  {
    schoolStart: '2027-08-22',
    summerStart: '2028-06-22',
    breaks: [
      brk('national', '2027-09-23'),
      brk('autumn', '2027-11-19', '2027-11-27'),
      brk('midyear', '2028-01-07', '2028-01-15'),
      brk('eid_fitr', '2028-02-18', '2028-03-04'),
      brk('eid_adha', '2028-04-28', '2028-05-13'),
    ],
  },
  {
    schoolStart: '2028-08-20',
    summerStart: '2029-06-28',
    breaks: [
      brk('national', '2028-09-24'),
      brk('autumn', '2028-11-17', '2028-11-25'),
      brk('midyear', '2029-01-05', '2029-01-13'),
      brk('eid_fitr', '2029-02-02', '2029-02-24'),
      brk('spring', '2029-03-16', '2029-03-24'),
      brk('eid_adha', '2029-04-19', '2029-04-29'),
    ],
  },
];

const WESTERN_YEARS: SchoolYear[] = [
  {
    schoolStart: '2026-08-30',
    summerStart: '2027-07-01',
    breaks: [
      brk('national', '2026-09-23', '2026-09-26'),
      brk('autumn', '2026-11-20', '2026-11-28'),
      brk('midyear', '2027-01-08', '2027-01-16'),
      brk('founding', '2027-02-19', '2027-02-22'),
      brk('eid_fitr', '2027-02-26', '2027-03-13'),
      brk('eid_adha', '2027-04-30', '2027-05-22'),
    ],
  },
  {
    schoolStart: '2027-08-29',
    summerStart: '2028-06-29',
    breaks: [
      brk('national', '2027-09-23'),
      brk('autumn', '2027-11-19', '2027-11-27'),
      brk('midyear', '2028-01-07', '2028-01-15'),
      brk('eid_fitr', '2028-02-18', '2028-03-04'),
      brk('eid_adha', '2028-04-21', '2028-05-13'),
    ],
  },
  {
    schoolStart: '2028-08-27',
    summerStart: '2029-07-05',
    breaks: [
      brk('national', '2028-09-24'),
      brk('autumn', '2028-11-24', '2028-12-02'),
      brk('midyear', '2029-01-05', '2029-01-13'),
      brk('eid_fitr', '2029-02-02', '2029-02-24'),
      brk('spring', '2029-03-23', '2029-03-31'),
      brk('eid_adha', '2029-04-13', '2029-04-29'),
    ],
  },
];

/** Summer that precedes the first listed school year (end of 1447). */
const PRIOR_SUMMER_START: Record<SchoolRegion, string> = {
  kingdom: '2026-06-25',
  western: '2026-07-02',
};

export function resolveSchoolRegion(city?: string | null): SchoolRegion {
  const raw = String(city || '').trim();
  if (WESTERN_CITY.test(raw)) return 'western';
  return 'kingdom';
}

function yearsFor(region: SchoolRegion): SchoolYear[] {
  return region === 'western' ? WESTERN_YEARS : KINGDOM_YEARS;
}

function coveringBreak(year: SchoolYear, ymd: string): SchoolBreak | null {
  return year.breaks.find((row) => ymd >= row.start && ymd <= row.end) ?? null;
}

function nextBreak(year: SchoolYear, ymd: string): SchoolBreak | null {
  const upcoming = year.breaks
    .filter((row) => row.start > ymd)
    .sort((a, b) => a.start.localeCompare(b.start));
  return upcoming[0] ?? null;
}

function snapOnBreak(row: SchoolBreak, today: string, region: SchoolRegion): SchoolPulseSnap {
  const untilEnd = Math.max(0, diffDays(today, row.end));
  return {
    region,
    phase: 'break',
    label: row.label,
    kicker: row.label,
    days: untilEnd,
    daysLabel: untilEnd <= 0 ? 'اليوم' : daysWord(untilEnd),
  };
}

function snapUntil(label: string, target: string, today: string, region: SchoolRegion): SchoolPulseSnap {
  const days = Math.max(0, diffDays(today, target));
  return {
    region,
    phase: 'school',
    label,
    kicker: `متبقي على ${label}`,
    days,
    daysLabel: days <= 0 ? 'اليوم' : daysWord(days),
  };
}

export function resolveSchoolPulse(
  at: Date = new Date(),
  city?: string | null,
): SchoolPulseSnap | null {
  const today = riyadhYmd(at);
  const region = resolveSchoolRegion(city);
  const years = yearsFor(region);
  const priorSummer = PRIOR_SUMMER_START[region];

  for (let i = 0; i < years.length; i += 1) {
    const year = years[i];
    const nextStart = years[i + 1]?.schoolStart ?? addDays(year.summerStart, 70);
    const summerEnd = addDays(nextStart, -1);

    if (today < year.schoolStart) {
      if (today >= priorSummer || i === 0) {
        const untilSchool = Math.max(0, diffDays(today, year.schoolStart));
        return {
          region,
          phase: 'break',
          label: BREAK_LABEL.summer,
          kicker: BREAK_LABEL.summer,
          days: untilSchool,
          daysLabel: untilSchool <= 0 ? 'اليوم' : daysWord(untilSchool),
        };
      }
      continue;
    }

    if (today >= year.schoolStart && today < year.summerStart) {
      const onBreak = coveringBreak(year, today);
      if (onBreak) return snapOnBreak(onBreak, today, region);
      const upcoming = nextBreak(year, today);
      if (upcoming) return snapUntil(upcoming.label, upcoming.start, today, region);
      return snapUntil(BREAK_LABEL.summer, year.summerStart, today, region);
    }

    if (today >= year.summerStart && today <= summerEnd) {
      const untilSchool = Math.max(0, diffDays(today, nextStart));
      return {
        region,
        phase: 'break',
        label: BREAK_LABEL.summer,
        kicker: BREAK_LABEL.summer,
        days: untilSchool,
        daysLabel: untilSchool <= 0 ? 'اليوم' : daysWord(untilSchool),
      };
    }
  }

  return null;
}

export function schoolPulseA11y(snap: SchoolPulseSnap | null): string {
  if (!snap) return 'الدراسة والعطل';
  return `${snap.kicker} ${snap.daysLabel}`;
}
