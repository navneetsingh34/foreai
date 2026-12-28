import { Prisma } from '@prisma/client';

// Conversions between API values and Postgres date/time/numeric columns.

/** "2026-09-04" -> Date at UTC midnight (Postgres `date`). */
export const toDbDate = (v: string | null | undefined) => (v ? new Date(`${v}T00:00:00.000Z`) : null);

/** "13:00" -> Date on 1970-01-01 (Postgres `time`, local wall-clock in sale_tz). */
export const toDbTime = (v: string | null | undefined) => (v ? new Date(`1970-01-01T${v.length === 5 ? `${v}:00` : v}.000Z`) : null);

export const fromDbDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
export const fromDbTime = (d: Date | null) => (d ? d.toISOString().slice(11, 16) : null);

/** Decimal -> number (null stays null; unknown money is never 0). */
export const num = (d: Prisma.Decimal | null) => (d === null ? null : d.toNumber());

/** Today's date in Idaho (Mountain), "YYYY-MM-DD". */
export function todayInIdaho(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Boise' }).format(new Date());
}
