import { createApplicationBoundary, type ApplicationBoundary, type Clock } from "@barber-shop/core";
import {
  createPool,
  createPostgresStore,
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

export type BarberShopRuntimeOptions = {
  clock?: Clock;
  pool?: Pool;
};

/** Wires the reference app to public core contracts and default adapters, independently of HTTP. */
export function createBarberShopRuntime(databaseUrl: string, options?: BarberShopRuntimeOptions): BarberShopRuntime {
  const pool = options?.pool ?? createPool(databaseUrl);
  return {
    pool,
    app: createApplicationBoundary({
      clock: options?.clock ?? new SystemClock(),
      identity: new LocalIdentity(pool),
      entitlement: new ExplicitEntitlementVerification(),
      guestDelivery: new NoopGuestDelivery(),
      unitOfWork: createPostgresUnitOfWork(pool),
      store: createPostgresStore(pool),
    }),
  };
}
