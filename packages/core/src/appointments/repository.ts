import type { Appointment, AppointmentPatch, CreateAppointmentInput } from "./types";

export interface AppointmentRepository {
  listByBusiness(businessId: string): Promise<Appointment[]>;
  listOverlapping(
    employeeId: string,
    from: Date,
    to: Date,
    options?: { excludeId?: string },
  ): Promise<Appointment[]>;
  findById(id: string): Promise<Appointment | null>;
  findByManageToken(token: string): Promise<Appointment | null>;
  create(input: CreateAppointmentInput): Promise<Appointment>;
  update(id: string, patch: AppointmentPatch): Promise<Appointment>;
}
