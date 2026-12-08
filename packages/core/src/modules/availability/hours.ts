import type { WorkingHourRecord } from "../../ports/store.js";

export type LocalInterval = {
  startLocal: string;
  endLocal: string;
  isBreak: boolean;
};

/** An exception replaces that weekday's weekly hours. An empty exception means the day is off. */
export function hoursForDate(
  weekly: WorkingHourRecord[],
  weekday: number,
  exception: LocalInterval[] | undefined,
): WorkingHourRecord[] {
  if (exception === undefined) {
    return weekly;
  }
  return [
    ...weekly.filter((row) => row.weekday !== weekday),
    ...exception.map((interval) => ({ weekday, ...interval })),
  ];
}
