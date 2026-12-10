export const APPOINTMENT_STATUSES = [
  'confirmed',
  'cancelled',
  'completed',
  'no_show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export type Appointment = {
  id: string;
  customerId: string;
  serviceId: string;
  staffMemberId: string;
  startsAt: Date;
  endsAt: Date;
  /** Price and duration as agreed at booking. Later edits to the service do not change them. */
  priceMinor: number;
  currency: string;
  durationMinutes: number;
  status: AppointmentStatus;
  /** Identifies the booking request, so that a repeated request creates nothing new. */
  requestKey: string;
  createdAt: Date;
};
