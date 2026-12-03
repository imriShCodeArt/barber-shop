export type BookingEventKind = "STARTED" | "CONFIRMED";

export interface BookingEvent {
  id: string;
  businessId: string;
  kind: BookingEventKind;
  createdAt: Date;
}

export interface AppointmentLog {
  id: string;
  businessId: string;
  appointmentId: string;
  summary: string;
  createdAt: Date;
}
