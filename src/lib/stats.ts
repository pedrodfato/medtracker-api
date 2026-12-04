import { isPausedAt, type Pause } from './pauses.js';

export type StatsMedication = {
  id: number;
  scheduleType: 'fixed' | 'interval' | 'weekly';
  intervalHours: number | null;
  daysOfWeek: number[] | null;
  startDate: Date;
  endDate?: Date | null;
  fixedTime?: string | null;
  pauses?: Pause[];
};

const HOUR_MS = 60 * 60 * 1000;

// Paused time between `from` and `until`, in hours.
function pausedHours(pauses: Pause[], from: Date, until: Date): number {
  let total = 0;
  for (const p of pauses) {
    const start = Math.max(p.start.getTime(), from.getTime());
    const end = Math.min(p.end ? p.end.getTime() : Infinity, until.getTime());
    if (end > start) total += end - start;
  }
  return total / HOUR_MS;
}
export type StatsDose = { medicationId: number; takenAt: Date };
export type Stats = {
  currentStreak: number;
  dosesTaken: number;
  weeklyAdherenceRate: number;
  missedDoses: number;
  missedByMedication: { medicationId: number; missedCount: number }[];
};

export function dateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function computeCurrentStreak(doses: StatsDose[], now: Date): number {
  const daysWithDose = new Set(doses.map((d) => dateKey(d.takenAt)));
  let streak = 0;
  const cursor = new Date(now);
  while (daysWithDose.has(dateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function daysBetweenInclusive(start: Date, end: Date): number {
  const startOfDay = new Date(start);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(end);
  endOfDay.setHours(0, 0, 0, 0);
  const diffDays = Math.round((endOfDay.getTime() - startOfDay.getTime()) / (24 * 60 * 60 * 1000));
  return Math.max(diffDays + 1, 0);
}

function expectedDosesInWindow(medication: StatsMedication, windowStart: Date, now: Date): number {
  const effectiveStart = medication.startDate.getTime() > windowStart.getTime() ? medication.startDate : windowStart;
  // A finished treatment stops expecting doses at its end date.
  const until = medication.endDate && medication.endDate.getTime() < now.getTime() ? medication.endDate : now;
  if (effectiveStart.getTime() > until.getTime()) return 0;

  const daysInWindow = daysBetweenInclusive(effectiveStart, until);

  const pauses = medication.pauses ?? [];

  if (medication.scheduleType === 'fixed' && pauses.length === 0) return daysInWindow;

  if (medication.scheduleType === 'fixed' || medication.scheduleType === 'weekly') {
    if (medication.scheduleType === 'weekly' && (!medication.daysOfWeek || medication.daysOfWeek.length === 0)) return 0;
    const [hours = 12, minutes = 0] = medication.fixedTime ? medication.fixedTime.split(':').map(Number) : [];
    let count = 0;
    const cursor = new Date(effectiveStart);
    cursor.setHours(0, 0, 0, 0);
    for (let i = 0; i < daysInWindow; i++) {
      const scheduled = medication.scheduleType === 'fixed' || medication.daysOfWeek!.includes(cursor.getDay());
      // A day's dose is not expected if it falls while the medication was paused.
      const slot = new Date(cursor);
      slot.setHours(hours, minutes, 0, 0);
      if (scheduled && !isPausedAt(pauses, slot)) count += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  }

  if (medication.scheduleType === 'interval' && medication.intervalHours) {
    const hoursInWindow = (until.getTime() - effectiveStart.getTime()) / HOUR_MS
      - pausedHours(pauses, effectiveStart, until);
    return Math.max(Math.floor(hoursInWindow / medication.intervalHours), 0);
  }

  return 0;
}

export function computeStats(medications: StatsMedication[], doses: StatsDose[], now: Date): Stats {
  const windowStart = new Date(now);
  windowStart.setDate(windowStart.getDate() - 6);
  windowStart.setHours(0, 0, 0, 0);

  const dosesInWindow = doses.filter((d) => d.takenAt.getTime() >= windowStart.getTime());

  let totalExpected = 0;
  let totalMissed = 0;
  const missedByMedication: { medicationId: number; missedCount: number }[] = [];
  for (const medication of medications) {
    const expected = expectedDosesInWindow(medication, windowStart, now);
    const taken = dosesInWindow.filter((d) => d.medicationId === medication.id).length;
    const missed = Math.max(expected - taken, 0);
    totalExpected += expected;
    totalMissed += missed;
    if (missed > 0) {
      missedByMedication.push({ medicationId: medication.id, missedCount: missed });
    }
  }
  missedByMedication.sort((a, b) => b.missedCount - a.missedCount);

  const weeklyAdherenceRate = totalExpected === 0
    ? 100
    : Math.round(((totalExpected - totalMissed) / totalExpected) * 100);

  return {
    currentStreak: computeCurrentStreak(doses, now),
    dosesTaken: doses.length,
    weeklyAdherenceRate,
    missedDoses: totalMissed,
    missedByMedication,
  };
}
