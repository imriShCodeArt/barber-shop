import type { CorePorts } from "../../ports/index.js";
import { businessProfileUseCases } from "./profile.js";
import { staffAccessUseCases } from "./staff-access.js";

export function businessUseCases(ports: Pick<CorePorts, "store" | "identity" | "clock" | "unitOfWork">) {
  return {
    ...businessProfileUseCases(ports),
    ...staffAccessUseCases(ports),
  };
}
