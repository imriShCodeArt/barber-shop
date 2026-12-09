import type { Money } from "../money.js";
import type { AppointmentStatus, CorePorts, ScheduleInterval } from "../ports/index.js";

export type Quote = {
  businessId: string;
  workerId: string;
  start: Date;
  end: Date;
  currency: string;
  items: { serviceId: string; price: Money; durationSeconds: number }[];
};

export type AppointmentAction = "amend" | "cancel" | "record_outcome";

export type AppointmentDetails = {
  appointmentId: string;
  revisionId: string;
  businessId: string;
  customerId: string;
  customerName: string;
  customerContact: string;
  workerId: string;
  workerName: string;
  channel: "online" | "phone" | "walk_in" | "other";
  status: AppointmentStatus;
  unservedReason?: string;
  start: Date;
  end: Date;
  currency: string;
  items: { serviceId: string; serviceName: string; price: Money; durationSeconds: number }[];
  total: Money;
  actions: AppointmentAction[];
};

export type CustomerSummary = {
  id: string;
  name: string;
  contact: string;
  linked: boolean;
};

export type Viewer = "staff" | "customer" | "guest";

type AmendmentSelection = {
  actorIdentityId: string;
  businessId: string;
  appointmentId: string;
  expectedRevisionId: string;
  workerId: string;
  serviceIds: string[];
  start: Date;
  guestSecret?: string;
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
    acceptedQuote?: Quote;
  }): Promise<{ appointmentId: string; guestSecret?: string }>;
  bookGuest(input: {
    acceptedQuote: Quote;
    customerName: string;
    customerContact: string;
    /** A private, cryptographically generated token from generateGuestSecret. Reuse it only for retries. */
    requestToken: string;
  }): Promise<{ appointmentId: string; guestSecret: string }>;
  quoteAmendment(input: AmendmentSelection): Promise<Quote>;
  amend(input: AmendmentSelection & {
    accepted: boolean;
    acceptedQuote?: Quote;
    idempotencyKey: string;
  }): Promise<{ appointmentId: string; revisionId: string }>;
  cancel(input: {
    actorIdentityId: string;
    businessId: string;
    appointmentId: string;
    idempotencyKey: string;
    guestSecret?: string;
  }): Promise<{ appointmentId: string }>;
  listAppointments(input: {
    actorIdentityId: string;
    businessId: string;
    fromLocalDate: string;
    toLocalDate: string;
    workerId?: string;
  }): Promise<AppointmentDetails[]>;
  recordOutcome(input: {
    actorIdentityId: string;
    businessId: string;
    appointmentId: string;
    outcome: "completed" | "no_show" | "unserved";
    reason?: string;
    idempotencyKey: string;
  }): Promise<{ appointmentId: string }>;
  retrieveGuestAppointment(input: { secret: string }): Promise<AppointmentDetails>;
  readAppointment(input: { actorIdentityId: string; businessId: string; appointmentId: string }): Promise<AppointmentDetails>;
  revokeGuestAccess(input: { actorIdentityId: string; businessId: string; appointmentId: string }): Promise<void>;
  recoverGuestAccess(input: {
    actorIdentityId: string;
    businessId: string;
    appointmentId: string;
    proofAccepted: boolean;
  }): Promise<{ secret: string }>;
  searchCustomers(input: { actorIdentityId: string; businessId: string; query: string }): Promise<CustomerSummary[]>;
  correctCustomer(input: {
    actorIdentityId: string;
    businessId: string;
    customerId: string;
    name: string;
    contact: string;
  }): Promise<void>;
  listCustomerAppointments(input: {
    actorIdentityId: string;
    businessId: string;
    customerId: string;
  }): Promise<AppointmentDetails[]>;
  listMyAppointments(input: { actorIdentityId: string; businessId: string }): Promise<AppointmentDetails[]>;
  linkGuestCustomer(input: {
    actorIdentityId: string;
    businessId: string;
    customerId: string;
    proofAccepted: boolean;
    subjectIdentityId?: string;
  }): Promise<void>;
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
