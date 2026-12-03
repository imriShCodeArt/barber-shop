export type AppointmentStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CHECKED_IN"
  | "IN_SERVICE"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export type BookingChannel = "ONLINE" | "PHONE" | "WHATSAPP" | "WALK_IN";

export interface AppointmentAddon {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
}

export interface Appointment {
  id: string;
  businessId: string;
  employeeId: string;
  serviceId: string;
  customerId: string;
  startsAt: Date;
  endsAt: Date;
  status: AppointmentStatus;
  channel: BookingChannel;
  priceCents: number;
  durationMinutes: number;
  bufferMinutes: number;
  manageToken: string;
  late: boolean;
  addons: AppointmentAddon[];
  notes: string | null;
  createdAt: Date;
}

export interface CreateAppointmentInput {
  businessId: string;
  employeeId: string;
  serviceId: string;
  customerId: string;
  startsAt: Date;
  endsAt: Date;
  status?: AppointmentStatus;
  channel?: BookingChannel;
  priceCents?: number;
  durationMinutes?: number;
  bufferMinutes?: number;
  manageToken?: string;
  late?: boolean;
  addons?: AppointmentAddon[];
  notes?: string | null;
}

export interface AppointmentPatch {
  employeeId?: string;
  serviceId?: string;
  startsAt?: Date;
  endsAt?: Date;
  status?: AppointmentStatus;
  priceCents?: number;
  durationMinutes?: number;
  bufferMinutes?: number;
  late?: boolean;
  addons?: AppointmentAddon[];
  notes?: string | null;
}

export const blockingStatuses: AppointmentStatus[] = [
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_SERVICE",
  "COMPLETED",
];

export function blocksAvailability(status: AppointmentStatus): boolean {
  return blockingStatuses.includes(status);
}

const transitions: Record<AppointmentStatus, AppointmentStatus[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["CHECKED_IN", "CANCELLED", "NO_SHOW"],
  CHECKED_IN: ["IN_SERVICE", "CANCELLED", "NO_SHOW"],
  IN_SERVICE: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

export function allowedTransitions(status: AppointmentStatus): AppointmentStatus[] {
  return transitions[status];
}
