import type { WeeklyWindow } from "./types";

export interface AvailabilityRepository {
  listForEmployee(employeeId: string): Promise<WeeklyWindow[]>;
  replaceForEmployee(
    employeeId: string,
    windows: Array<Pick<WeeklyWindow, "dayOfWeek" | "startMinute" | "endMinute">>,
  ): Promise<WeeklyWindow[]>;
}
