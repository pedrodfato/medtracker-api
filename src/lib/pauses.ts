// A period when the user stopped taking a medication. `end` is null while
// the pause is still running. Times are in the same zone as the schedule.
export type Pause = { start: Date; end: Date | null };

export function isPausedAt(pauses: Pause[] | undefined, t: Date): boolean {
  if (!pauses) return false;
  const ms = t.getTime();
  return pauses.some((p) => p.start.getTime() <= ms && (p.end === null || ms < p.end.getTime()));
}

export function openPause(pauses: Pause[] | undefined): Pause | null {
  return pauses?.find((p) => p.end === null) ?? null;
}
