import type { Appointment } from './appointment.js';
import type { Customer } from './customer.js';
import type { StaffMember, WorkingHours } from './staff-member.js';

export type StaffRole = 'owner' | 'staff';

export type StaffAccess = {
  accountId: string;
  staffMemberId: string;
  role: StaffRole;
};

/** A null staff member means a closure for the whole business. */
export type ScheduleBlock = {
  id: string;
  staffMemberId: string | null;
  startsAt: Date;
  endsAt: Date;
};

/** Only returned after authorization; the appointment fields are its agreed terms. */
export type ManagedAppointment = Appointment & {
  customer: Customer;
  staffName: string;
  serviceName: string;
};

export type StaffConfiguration = StaffMember & {
  serviceIds: string[];
  hours: WorkingHours[];
};
