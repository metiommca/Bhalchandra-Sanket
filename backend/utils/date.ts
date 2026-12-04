import { env } from '../config/env.ts';

/**
 * Returns today's date in Asia/Kolkata (YYYY-MM-DD), unless REFERENCE_DATE is explicitly set.
 */
export function getReferenceToday(): string {
  if (env.referenceDateOverride) {
    return env.referenceDateOverride;
  }
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export function isBatchExpired(expiryDate: string, referenceDate = getReferenceToday()): boolean {
  return expiryDate <= referenceDate;
}

export function daysUntilExpiry(expiryDate: string, referenceDate = getReferenceToday()): number {
  const ref = new Date(`${referenceDate}T00:00:00Z`).getTime();
  const exp = new Date(`${expiryDate}T00:00:00Z`).getTime();
  return Math.ceil((exp - ref) / (1000 * 60 * 60 * 24));
}

export function formatISTTimeLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Updated recently';
  const hh = d.toLocaleTimeString('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `Updated ${hh} IST`;
}

export function shiftIsoDate(dateYmd: string, deltaDays: number): string {
  const ms = new Date(`${dateYmd}T00:00:00Z`).getTime() + deltaDays * 86400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function filterByPeriod(
  isoOrDate: string,
  period: string,
  referenceDate = getReferenceToday()
): boolean {
  const datePart = isoOrDate.slice(0, 10);
  if (period === 'today') return datePart === referenceDate;
  if (period === '7d') {
    const start = shiftIsoDate(referenceDate, -6);
    return datePart >= start && datePart <= referenceDate;
  }
  if (period === 'dec1_3') {
    return datePart >= '2026-12-01' && datePart <= '2026-12-03';
  }
  // 'month' -> from 1st of referenceDate's month through referenceDate
  const monthStart = `${referenceDate.slice(0, 7)}-01`;
  return datePart >= monthStart && datePart <= referenceDate;
}

export function currentISTTimestamp(referenceDate = getReferenceToday()): string {
  const now = new Date();
  const istTime = now.toLocaleTimeString('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  return `${referenceDate}T${istTime}+05:30`;
}
