export type { Clock } from "./clock.js";
export type { IdentityPort, UserIdentityId } from "./identity.js";
export type { EntitlementVerification } from "./entitlement.js";
export type { GuestCredentialDelivery } from "./guest-delivery.js";
export type { UnitOfWork } from "./unit-of-work.js";
export type {
  AppointmentAccessRecord,
  AppointmentRecord,
  AppointmentSnapshot,
  AppointmentStatus,
  BusinessClosureRecord,
  BusinessRecord,
  ConfirmedOccupancy,
  CustomerRecord,
  IdempotencyRecord,
  FutureConfirmedItem,
  OperationalStore,
  RevisionRecord,
  RevisionServiceRecord,
  ScheduleExceptionRecord,
  ScheduleInterval,
  ServiceCategoryRecord,
  ServiceRecord,
  StaffAccessRecord,
  WorkerRecord,
  WorkerServiceRecord,
  WorkingHourRecord,
} from "./store.js";

import type { Clock } from "./clock.js";
import type { IdentityPort } from "./identity.js";
import type { EntitlementVerification } from "./entitlement.js";
import type { GuestCredentialDelivery } from "./guest-delivery.js";
import type { UnitOfWork } from "./unit-of-work.js";
import type { OperationalStore } from "./store.js";

export type CorePorts = {
  clock: Clock;
  identity: IdentityPort;
  entitlement: EntitlementVerification;
  guestDelivery: GuestCredentialDelivery;
  unitOfWork: UnitOfWork;
  store: OperationalStore;
};
