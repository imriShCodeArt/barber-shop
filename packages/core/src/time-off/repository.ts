import type { CreateTimeOffInput, TimeOff } from "./types";

export interface TimeOffRepository {
  listForEmployee(employeeId: string): Promise<TimeOff[]>;
  listForEmployees(employeeIds: string[]): Promise<TimeOff[]>;
  findById(id: string): Promise<TimeOff | null>;
  create(input: CreateTimeOffInput): Promise<TimeOff>;
  remove(id: string): Promise<void>;
}
