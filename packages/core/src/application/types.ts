import type { Money } from "../money.js";
import type { CorePorts, ScheduleInterval } from "../ports/index.js";

export type Quote = {
  businessId: string;
  workerId: string;
  start: Date;
  end: Date;
  currency: string;
  items: { serviceId: string; price: Money; durationSeconds: number }[];
};

export type ApplicationBoundary = {
  ports: CorePorts;
  initializeBusiness(input: {
    actorIdentityId: string;
    name: string;
    timeZone: string;
    currency: string;
    slotIntervalMinutes: number;
    bookingHorizonDays: number;
  }): Promise<{ businessId: string }>;
  addWorker(input: { actorIdentityId: string; businessId: string; displayName: string }): Promise<{ workerId: string }>;
  addService(input: {
    actorIdentityId: string;
    businessId: string;
    name: string;
    price: Money;
    durationSeconds: number;
    categoryId?: string;
  }): Promise<{ serviceId: string }>;
  assignWorkerService(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    serviceId: string;
    priceOverride?: Money;
    durationOverrideSeconds?: number;
  }): Promise<void>;
  setWeeklyHours(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    weekday: number;
    startLocal: string;
    endLocal: string;
  }): Promise<void>;
  setWeeklySchedule(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    weekday: number;
    intervals: ScheduleInterval[];
  }): Promise<void>;
  setScheduleException(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    localDate: string;
    intervals: ScheduleInterval[];
    isDisruption: boolean;
  }): Promise<void>;
  clearScheduleException(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    localDate: string;
  }): Promise<void>;
  addBusinessClosure(input: {
    actorIdentityId: string;
    businessId: string;
    start: Date;
    end: Date;
    isDisruption: boolean;
  }): Promise<{ closureId: string }>;
  listAffectedAppointments(input: {
    actorIdentityId: string;
    businessId: string;
  }): Promise<{ appointmentId: string; workerId: string; start: Date; end: Date }[]>;
  listAvailability(input: {
    businessId: string;
    workerId: string;
    serviceIds: string[];
    localDate: string;
  }): Promise<{ starts: Date[] }>;
  quote(input: { businessId: string; workerId: string; serviceIds: string[]; start: Date }): Promise<Quote>;
  book(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    serviceIds: string[];
    start?: Date;
    customerName?: string;
    customerContact?: string;
    customerId?: string;
    idempotencyKey: string;
    channel?: "online" | "phone" | "walk_in" | "other";
    immediate?: boolean;
  }): Promise<{ appointmentId: string }>;
  amend(input: {
    actorIdentityId: string;
    businessId: string;
    appointmentId: string;
    expectedRevisionId: string;
    workerId: string;
    serviceIds: string[];
    start: Date;
    accepted: boolean;
    idempotencyKey: string;
  }): Promise<{ appointmentId: string; revisionId: string }>;
  cancel(input: {
    actorIdentityId: string;
    businessId: string;
    appointmentId: string;
    idempotencyKey: string;
  }): Promise<{ appointmentId: string }>;
  readBusiness(businessId: string): Promise<{
    id: string;
    name: string;
    timeZone: string;
    currency: string;
    slotIntervalMinutes: number;
    bookingHorizonDays: number;
  }>;
  updateBusinessProfile(input: {
    actorIdentityId: string;
    businessId: string;
    name: string;
    timeZone: string;
    currency: string;
  }): Promise<void>;
  updateBookingPolicy(input: {
    actorIdentityId: string;
    businessId: string;
    slotIntervalMinutes: number;
    bookingHorizonDays: number;
  }): Promise<void>;
  grantStaffAccess(input: {
    actorIdentityId: string;
    businessId: string;
    userIdentityId: string;
    role: "owner" | "staff";
    appointmentScope: "business" | "own_worker";
    workerId?: string;
  }): Promise<void>;
  revokeStaffAccess(input: { actorIdentityId: string; businessId: string; userIdentityId: string }): Promise<void>;
  updateWorker(input: { actorIdentityId: string; businessId: string; workerId: string; displayName: string }): Promise<void>;
  setWorkerActive(input: { actorIdentityId: string; businessId: string; workerId: string; active: boolean }): Promise<void>;
  addServiceCategory(input: { actorIdentityId: string; businessId: string; name: string }): Promise<{ categoryId: string }>;
  updateService(input: {
    actorIdentityId: string;
    businessId: string;
    serviceId: string;
    name: string;
    price: Money;
    durationSeconds: number;
    active: boolean;
    categoryId?: string;
  }): Promise<void>;
  updateWorkerService(input: {
    actorIdentityId: string;
    businessId: string;
    workerId: string;
    serviceId: string;
    priceOverride?: Money;
    durationOverrideSeconds?: number;
  }): Promise<void>;
  removeWorkerService(input: { actorIdentityId: string; businessId: string; workerId: string; serviceId: string }): Promise<void>;
  readEffectiveTerms(input: {
    businessId: string;
    workerId: string;
    serviceIds: string[];
  }): Promise<{ currency: string; items: Quote["items"]; durationSeconds: number; total: Money }>;
  registerAccount(input: { login: string; password: string }): Promise<{ userIdentityId: string }>;
  signIn(input: { login: string; password: string }): Promise<{ userIdentityId: string; sessionId: string } | undefined>;
  signOut(input: { sessionId: string }): Promise<void>;
  authenticatedIdentity(sessionId: string): Promise<string | undefined>;
  requestAccountRecovery(input: { login: string }): Promise<{ secret: string } | undefined>;
  completeAccountRecovery(input: { login: string; secret: string; newPassword: string }): Promise<void>;
};
