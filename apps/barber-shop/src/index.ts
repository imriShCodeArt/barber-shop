import { createApplicationBoundary, type ApplicationBoundary } from "@barber-shop/core";
import {
  createPool,
  createPostgresUnitOfWork,
  ExplicitEntitlementVerification,
  LocalIdentity,
  NoopGuestDelivery,
  SystemClock,
  type Pool,
} from "@barber-shop/adapters";

export type BarberShopRuntime = {
  pool: Pool;
  app: ApplicationBoundary;
};

/** Wires the reference app to public core contracts and default adapters. No HTTP or UI kit yet. */
export function createBarberShopRuntime(databaseUrl: string): BarberShopRuntime {
  const pool = createPool(databaseUrl);
  return {
    pool,
    app: createApplicationBoundary({
      clock: new SystemClock(),
      identity: new LocalIdentity(pool),
      entitlement: new ExplicitEntitlementVerification(),
      guestDelivery: new NoopGuestDelivery(),
      unitOfWork: createPostgresUnitOfWork(pool),
    }),
  };
}
