import type { Money } from "../money.js";
import type { OccupiedInterval } from "../modules/booking/overlap.js";

export type BusinessRecord = {
  id: string;
  name: string;
  timeZone: string;
  currency: string;
  slotIntervalMinutes: number;
  bookingHorizonDays: number;
};

export type StaffAccessRecord = {
  id: string;
  businessId: string;
  userIdentityId: string;
  role: "owner" | "staff";
  appointmentScope: "business" | "own_worker";
  workerId: string | undefined;
  revokedAt: Date | undefined;
};

export type WorkerRecord = {
  id: string;
  businessId: string;
  displayName: string;
  active: boolean;
};

export type ServiceRecord = {
  id: string;
  businessId: string;
  name: string;
  defaultPrice: Money;
  defaultDurationSeconds: number;
  active: boolean;
};

export type WorkerServiceRecord = {
  workerId: string;
  serviceId: string;
  priceOverride: Money | undefined;
  durationOverrideSeconds: number | undefined;
};

export type WorkingHourRecord = {
  weekday: number;
  startLocal: string;
  endLocal: string;
  isBreak: boolean;
};

export type OperationalStore = {
  insertBusiness(row: BusinessRecord): Promise<void>;
  getBusiness(id: string): Promise<BusinessRecord | undefined>;
  insertStaffAccess(row: StaffAccessRecord): Promise<void>;
  findStaffAccess(businessId: string, userIdentityId: string): Promise<StaffAccessRecord | undefined>;
  insertWorker(row: WorkerRecord): Promise<void>;
  getWorker(id: string): Promise<WorkerRecord | undefined>;
  insertService(row: ServiceRecord): Promise<void>;
  getService(id: string): Promise<ServiceRecord | undefined>;
  insertWorkerService(row: WorkerServiceRecord & { id: string; businessId: string }): Promise<void>;
  getWorkerService(workerId: string, serviceId: string): Promise<WorkerServiceRecord | undefined>;
  replaceWeeklyHours(input: {
    id: string;
    businessId: string;
    workerId: string;
    weekday: number;
    startLocal: string;
    endLocal: string;
  }): Promise<void>;
  listWorkingHours(workerId: string): Promise<WorkingHourRecord[]>;
  listOccupancy(workerId: string): Promise<OccupiedInterval[]>;
  insertCustomer(row: { id: string; businessId: string; name: string; contact: string }): Promise<void>;
  insertAppointment(row: {
    id: string;
    businessId: string;
    customerId: string;
    channel: string;
    status: string;
    createdAt: Date;
  }): Promise<void>;
  insertRevision(row: {
    id: string;
    businessId: string;
    appointmentId: string;
    revisionNumber: number;
    workerId: string;
    scheduledStart: Date;
    currency: string;
  }): Promise<void>;
  insertAppointmentService(row: {
    id: string;
    businessId: string;
    revisionId: string;
    serviceId: string;
    position: number;
    agreedPrice: Money;
    agreedDurationSeconds: number;
  }): Promise<void>;
  setCurrentRevision(appointmentId: string, businessId: string, revisionId: string): Promise<void>;
  insertOccupancy(row: {
    appointmentId: string;
    businessId: string;
    workerId: string;
    start: Date;
    end: Date;
  }): Promise<void>;
  findIdempotency(businessId: string, key: string): Promise<string | undefined>;
  insertIdempotency(row: {
    businessId: string;
    key: string;
    command: "book";
    appointmentId: string;
  }): Promise<void>;
};
