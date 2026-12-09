import type { CorePorts } from "../ports/index.js";
import { accessUseCases } from "./access.js";
import { accountUseCases } from "./accounts/index.js";
import { bookingUseCases } from "./booking.js";
import { businessUseCases } from "./business/index.js";
import { catalogUseCases } from "./catalog/index.js";
import { scheduleUseCases } from "./schedule/index.js";
import { createShared } from "./shared.js";
import type { ApplicationBoundary } from "./types.js";

export type { ApplicationBoundary, AppointmentAction, AppointmentDetails, CustomerSummary, Quote } from "./types.js";

export function createApplicationBoundary(ports: CorePorts): ApplicationBoundary {
  const shared = createShared(ports);
  return {
    ports,
    ...accountUseCases(ports),
    ...businessUseCases(ports),
    ...catalogUseCases(ports),
    ...scheduleUseCases(ports),
    ...bookingUseCases(shared),
    ...accessUseCases(shared),
  };
}
