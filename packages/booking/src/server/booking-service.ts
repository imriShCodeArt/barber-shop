import { createDeskService, type MessageDelivery, type Repositories } from "@barbershop/core";

export function createBookingService(repos: Repositories, delivery?: MessageDelivery) {
  return createDeskService(repos, delivery ? { delivery } : undefined);
}

export type { CustomerDetails as BookingCustomerInput } from "@barbershop/core";
