import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStats } from './stats.js';

test('dosesTaken counts all doses regardless of date', () => {
  const now = new Date('2026-09-09T12:00:00');
  const doses = [
    { medicationId: 1, takenAt: new Date('2026-09-01T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-08T08:00:00') },
  ];
  const stats = computeStats([], doses, now);
  assert.equal(stats.dosesTaken, 2);
});

test('currentStreak counts consecutive days up to today with at least one dose', () => {
  const now = new Date('2026-09-09T12:00:00');
  const doses = [
    { medicationId: 1, takenAt: new Date('2026-09-09T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-08T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-07T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-05T08:00:00') }, // gap on the 6th breaks the streak
  ];
  const stats = computeStats([], doses, now);
  assert.equal(stats.currentStreak, 3);
});

test('currentStreak is 0 when no dose was taken today or yesterday', () => {
  const now = new Date('2026-09-09T12:00:00');
  const doses = [{ medicationId: 1, takenAt: new Date('2026-09-01T08:00:00') }];
  const stats = computeStats([], doses, now);
  assert.equal(stats.currentStreak, 0);
});

test('weeklyAdherenceRate and missedDoses for a fixed-schedule medication with one miss', () => {
  // 2026-09-09 is Wednesday. Window is the 7 days ending today: 2026-09-03..2026-09-09 (7 expected doses for a daily fixed schedule).
  const now = new Date('2026-09-09T20:00:00');
  const medications = [{ id: 1, scheduleType: 'fixed' as const, intervalHours: null, daysOfWeek: null, startDate: new Date('2026-08-01T00:00:00') }];
  const doses = [
    { medicationId: 1, takenAt: new Date('2026-09-03T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-04T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-05T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-06T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-07T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-08T08:00:00') },
    // 2026-09-09 not taken yet -> 1 missed out of 7 expected
  ];
  const stats = computeStats(medications, doses, now);
  assert.equal(stats.missedDoses, 1);
  assert.equal(stats.weeklyAdherenceRate, 86); // round(6/7 * 100)
});

test('weekly adherence with zero expected doses reports 100% and 0 missed', () => {
  const now = new Date('2026-09-09T20:00:00');
  const stats = computeStats([], [], now);
  assert.equal(stats.weeklyAdherenceRate, 100);
  assert.equal(stats.missedDoses, 0);
});

test('a medication added today is not charged for doses missed before it existed', () => {
  const now = new Date('2026-09-09T20:00:00');
  const medications = [{ id: 1, scheduleType: 'fixed' as const, intervalHours: null, daysOfWeek: null, startDate: new Date('2026-09-09T09:00:00') }];
  const doses = [{ medicationId: 1, takenAt: new Date('2026-09-09T10:00:00') }];
  const stats = computeStats(medications, doses, now);
  assert.equal(stats.missedDoses, 0);
  assert.equal(stats.weeklyAdherenceRate, 100);
});

test('missedByMedication breaks down missed doses per medication, sorted by count desc, zero-miss meds omitted', () => {
  const now = new Date('2026-09-09T20:00:00');
  const medications = [
    { id: 1, scheduleType: 'fixed' as const, intervalHours: null, daysOfWeek: null, startDate: new Date('2026-08-01T00:00:00') }, // 7 expected, 0 taken -> 7 missed
    { id: 2, scheduleType: 'fixed' as const, intervalHours: null, daysOfWeek: null, startDate: new Date('2026-08-01T00:00:00') }, // 7 expected, 5 taken -> 2 missed
    { id: 3, scheduleType: 'fixed' as const, intervalHours: null, daysOfWeek: null, startDate: new Date('2026-08-01T00:00:00') }, // 7 expected, 7 taken -> 0 missed, omitted
  ];
  const doses = [
    { medicationId: 2, takenAt: new Date('2026-09-03T08:00:00') },
    { medicationId: 2, takenAt: new Date('2026-09-04T08:00:00') },
    { medicationId: 2, takenAt: new Date('2026-09-05T08:00:00') },
    { medicationId: 2, takenAt: new Date('2026-09-06T08:00:00') },
    { medicationId: 2, takenAt: new Date('2026-09-07T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-03T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-04T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-05T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-06T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-07T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-08T08:00:00') },
    { medicationId: 3, takenAt: new Date('2026-09-09T08:00:00') },
  ];
  const stats = computeStats(medications, doses, now);
  assert.deepEqual(stats.missedByMedication, [
    { medicationId: 1, missedCount: 7 },
    { medicationId: 2, missedCount: 2 },
  ]);
});

test('computeStats: não espera doses depois do endDate do tratamento', () => {
  const stats = computeStats(
    [{
      id: 1,
      scheduleType: 'fixed',
      intervalHours: null,
      daysOfWeek: null,
      startDate: new Date('2026-11-01T08:00:00-03:00'),
      endDate: new Date('2026-11-03T23:59:59.999-03:00'),
    }],
    [],
    new Date('2026-11-08T12:00:00-03:00'),
  );
  // Janela da semana começa em 02/11; o tratamento só vai até 03/11 (2 dias).
  assert.equal(stats.missedDoses, 2);
});

test('paused days are not counted as missed doses', () => {
  const now = new Date('2026-09-09T12:00:00');
  const medication = {
    id: 1,
    scheduleType: 'fixed' as const,
    intervalHours: null,
    daysOfWeek: null,
    fixedTime: '08:00',
    startDate: new Date('2026-09-01T00:00:00'),
    // Paused since the 5th and still paused.
    pauses: [{ start: new Date('2026-09-05T00:00:00'), end: null }],
  };
  // Window is the 3rd..9th: doses expected only on the 3rd and 4th.
  const doses = [
    { medicationId: 1, takenAt: new Date('2026-09-03T08:00:00') },
    { medicationId: 1, takenAt: new Date('2026-09-04T08:00:00') },
  ];
  const stats = computeStats([medication], doses, now);
  assert.equal(stats.missedDoses, 0);
  assert.equal(stats.weeklyAdherenceRate, 100);
});

test('interval schedule does not expect doses while paused', () => {
  const now = new Date('2026-09-09T12:00:00');
  const medication = {
    id: 1,
    scheduleType: 'interval' as const,
    intervalHours: 12,
    daysOfWeek: null,
    startDate: new Date('2026-09-09T00:00:00'),
    pauses: [{ start: new Date('2026-09-09T00:00:00'), end: null }],
  };
  const stats = computeStats([medication], [], now);
  assert.equal(stats.missedDoses, 0);
});
