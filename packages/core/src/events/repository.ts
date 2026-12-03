import type { AppointmentLog, BookingEvent, BookingEventKind } from "./types";

export interface BookingEventRepository {
  listByBusiness(businessId: string): Promise<BookingEvent[]>;
  create(input: { businessId: string; kind: BookingEventKind }): Promise<BookingEvent>;
}

export interface AppointmentLogRepository {
  listByBusiness(businessId: string): Promise<AppointmentLog[]>;
  create(input: { businessId: string; appointmentId: string; summary: string }): Promise<AppointmentLog>;
}
