/** Half-open occupancy interval `[start, end)` for one worker. */
export type OccupiedInterval = {
  workerId: string;
  start: Date;
  end: Date;
};

/**
 * Same-worker overlap: startA < endB && startB < endA.
 * Adjacent intervals may meet. Different workers do not conflict.
 */
export function occupancyOverlaps(a: OccupiedInterval, b: OccupiedInterval): boolean {
  if (a.workerId !== b.workerId) {
    return false;
  }
  return a.start < b.end && b.start < a.end;
}
