/**
 * Utilities for Vietnamese date (DD/MM/YYYY), VND currency, phone parsing, and accent-insensitive search.
 */

export interface DateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateParts(parts: DateParts): string {
  return `${pad2(parts.day)}/${pad2(parts.month)}/${parts.year}`;
}

export function getTodayVnDate(): string {
  const now = new Date();
  return formatDateParts({
    day: now.getDate(),
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });
}

export function parseVnDate(input: string): DateParts | null {
  if (!input) return null;
  const trimmed = input.trim();

  // Match DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/.exec(trimmed);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10);
    const year = parseInt(dmyMatch[3], 10);
    if (isValidDateParts(year, month, day)) {
      return { year, month, day };
    }
    return null;
  }

  // Match YYYY-MM-DD (ISO date prefix)
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (isValidDateParts(year, month, day)) {
      return { year, month, day };
    }
  }

  return null;
}

export function isValidDateParts(year: number, month: number, day: number): boolean {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1) {
    return false;
  }
  const maxDay = daysInMonth(year, month);
  return day <= maxDay;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function addMonthsClamped(vnDateStr: string, monthsToAdd: number): string {
  const parts = parseVnDate(vnDateStr);
  if (!parts) return vnDateStr;

  const totalMonths = parts.year * 12 + (parts.month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const targetDay = Math.min(parts.day, maxDay);

  return formatDateParts({
    year: targetYear,
    month: targetMonth,
    day: targetDay,
  });
}

export function compareVnDates(a: string, b: string): number {
  const pa = parseVnDate(a);
  const pb = parseVnDate(b);
  if (!pa || !pb) return a.localeCompare(b);
  const numA = pa.year * 10000 + pa.month * 100 + pa.day;
  const numB = pb.year * 10000 + pb.month * 100 + pb.day;
  return numA - numB;
}

/**
 * Returns (toDate - fromDate) in whole calendar days.
 * Positive means toDate is in the future relative to fromDate.
 */
export function diffVnDays(fromVnDate: string, toVnDate: string): number {
  const pa = parseVnDate(fromVnDate);
  const pb = parseVnDate(toVnDate);
  if (!pa || !pb) return 0;

  const utcA = Date.UTC(pa.year, pa.month - 1, pa.day);
  const utcB = Date.UTC(pb.year, pb.month - 1, pb.day);
  return Math.round((utcB - utcA) / 86400000);
}

/**
 * Converts Excel serial date number (1900 date system) into DD/MM/YYYY.
 */
export function excelSerialToVnDate(serial: number): string {
  // Excel treats 1900 as a leap year; serial 25569 is 1970-01-01
  const utcMs = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(utcMs);
  return formatDateParts({
    day: d.getUTCDate(),
    month: d.getUTCMonth() + 1,
    year: d.getUTCFullYear(),
  });
}

export function formatVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe).toString();
  const grouped = abs.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${grouped} ₫`;
}

export function formatNumberGrouped(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function formatCompactVnd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const val = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}${val} tỷ`;
  }
  if (abs >= 1_000_000) {
    const val = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',');
    return `${sign}${val} tr`;
  }
  if (abs >= 1_000) {
    const val = Math.round(abs / 1_000);
    return `${sign}${val}k`;
  }
  return formatVnd(safe);
}

export function parseCurrencyDigits(text: string): number {
  const digits = text.replace(/[^\d]/g, '');
  if (!digits) return 0;
  return parseInt(digits, 10);
}

/**
 * Parses decimal percentage text supporting both Vietnamese comma (2,66) and dot (2.66).
 */
export function parseDecimalPercent(text: string): number {
  if (!text) return 0;
  const cleaned = text.replace(',', '.').replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized =
    parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

/**
 * Extracts one or more Vietnamese phone numbers from a string like "0919910079 - 0862993153".
 */
export function extractPhoneNumbers(raw: string): string[] {
  if (!raw) return [];
  const parts = raw
    .split(/[-/,;\n|]+/)
    .map((segment) => segment.replace(/[^\d+]/g, '').trim())
    .filter((segment) => segment.length >= 8);
  return Array.from(new Set(parts));
}

/**
 * Normalizes Vietnamese text to lowercase ASCII for fast accent-insensitive search.
 */
export function normalizeSearchText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Extracts "MM/YYYY" from a Vietnamese date string "DD/MM/YYYY".
 */
export function getVnMonthYear(vnDateStr: string): string | null {
  const parts = parseVnDate(vnDateStr);
  if (!parts) return null;
  return `${pad2(parts.month)}/${parts.year}`;
}

export function compareVnMonthYearDesc(a: string, b: string): number {
  const [ma, ya] = a.split('/').map((n) => parseInt(n, 10));
  const [mb, yb] = b.split('/').map((n) => parseInt(n, 10));
  if (!Number.isFinite(ma) || !Number.isFinite(ya) || !Number.isFinite(mb) || !Number.isFinite(yb)) {
    return b.localeCompare(a);
  }
  return yb * 100 + mb - (ya * 100 + ma);
}
