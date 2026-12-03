import type { Employee } from "./types";

export interface SaveEmployeeInput {
  businessId: string;
  name: string;
  title: string | null;
  bio: string | null;
  active: boolean;
}

export interface EmployeeRepository {
  listByBusiness(businessId: string, options?: { includeInactive?: boolean }): Promise<Employee[]>;
  findById(id: string): Promise<Employee | null>;
  listServiceIds(employeeId: string): Promise<string[]>;
  create(input: SaveEmployeeInput): Promise<Employee>;
  update(id: string, patch: Partial<Omit<SaveEmployeeInput, "businessId">>): Promise<Employee>;
  setServiceIds(employeeId: string, serviceIds: string[]): Promise<void>;
}
