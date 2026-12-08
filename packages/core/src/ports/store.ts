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

export type ServiceCategoryRecord = {
  id: string;
  businessId: string;
  name: string;
};

export type ServiceRecord = {
  id: string;
  businessId: string;
  categoryId: string | undefined;
  name: string;
  defaultPrice: Money;
  defaultDurationSeconds: number;
  active: boolean;
};

export type FutureConfirmedItem = {
  appointmentId: string;
  workerId: string;
  serviceId: string;
  agreedPrice: Money;
  agreedDurationSeconds: number;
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

export type ScheduleInterval = {
  startLocal: string;
  endLocal: string;
  isBreak: boolean;
};

export type ScheduleExceptionRecord = {
  localDate: string;
  isDisruption: boolean;
  intervals: ScheduleInterval[];
};

export type BusinessClosureRecord = {
  id: string;
  businessId: string;
  start: Date;
  end: Date;
  isDisruption: boolean;
};

export type ConfirmedOccupancy = {
  appointmentId: string;
  businessId: string;
  workerId: string;
  start: Date;
  end: Date;
};

export type OperationalStore = {
  insertBusiness(row: BusinessRecord): Promise<void>;
  updateBusiness(row: BusinessRecord): Promise<void>;
  getBusiness(id: string): Promise<BusinessRecord | undefined>;
  countAppointments(businessId: string): Promise<number>;
  insertStaffAccess(row: StaffAccessRecord): Promise<void>;
  updateStaffAccess(row: StaffAccessRecord): Promise<void>;
  findStaffAccess(businessId: string, userIdentityId: string): Promise<StaffAccessRecord | undefined>;
  lockActiveOwners(businessId: string): Promise<StaffAccessRecord[]>;
  insertWorker(row: WorkerRecord): Promise<void>;
  updateWorker(row: WorkerRecord): Promise<void>;
  getWorker(id: string): Promise<WorkerRecord | undefined>;
  insertCategory(row: ServiceCategoryRecord): Promise<void>;
  getCategory(id: string): Promise<ServiceCategoryRecord | undefined>;
  insertService(row: ServiceRecord): Promise<void>;
  updateService(row: ServiceRecord): Promise<void>;
  getService(id: string): Promise<ServiceRecord | undefined>;
  insertWorkerService(row: WorkerServiceRecord & { id: string; businessId: string }): Promise<void>;
  updateWorkerService(row: WorkerServiceRecord): Promise<void>;
  deleteWorkerService(workerId: string, serviceId: string): Promise<void>;
  getWorkerService(workerId: string, serviceId: string): Promise<WorkerServiceRecord | undefined>;
  listFutureConfirmedItems(businessId: string, now: Date): Promise<FutureConfirmedItem[]>;
  replaceWeeklyHours(input: {
    id: string;
    businessId: string;
    workerId: string;
    weekday: number;
    startLocal: string;
    endLocal: string;
  }): Promise<void>;
  replaceWeekdayIntervals(input: {
    businessId: string;
    workerId: string;
    weekday: number;
    intervals: { id: string; startLocal: string; endLocal: string; isBreak: boolean }[];
  }): Promise<void>;
  listWorkingHours(workerId: string): Promise<WorkingHourRecord[]>;
  getScheduleException(workerId: string, localDate: string): Promise<ScheduleExceptionRecord | undefined>;
  listScheduleExceptions(workerId: string): Promise<ScheduleExceptionRecord[]>;
  upsertScheduleException(input: {
    id: string;
    businessId: string;
    workerId: string;
    localDate: string;
    isDisruption: boolean;
    intervals: { id: string; startLocal: string; endLocal: string; isBreak: boolean }[];
  }): Promise<void>;
  clearScheduleException(workerId: string, localDate: string): Promise<void>;
  insertClosure(row: BusinessClosureRecord): Promise<void>;
  listClosures(businessId: string): Promise<BusinessClosureRecord[]>;
  listConfirmedOccupancy(businessId: string): Promise<ConfirmedOccupancy[]>;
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
