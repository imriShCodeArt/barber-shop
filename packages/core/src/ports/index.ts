export type { Clock } from "./clock.js";
export type { IdentityPort, UserIdentityId } from "./identity.js";
export type { EntitlementVerification } from "./entitlement.js";
export type { GuestCredentialDelivery } from "./guest-delivery.js";
export type { UnitOfWork } from "./unit-of-work.js";

export type CorePorts = {
  clock: import("./clock.js").Clock;
  identity: import("./identity.js").IdentityPort;
  entitlement: import("./entitlement.js").EntitlementVerification;
  guestDelivery: import("./guest-delivery.js").GuestCredentialDelivery;
  unitOfWork: import("./unit-of-work.js").UnitOfWork;
};
