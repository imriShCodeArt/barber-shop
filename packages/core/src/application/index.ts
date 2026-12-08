import type { CorePorts } from "../ports/index.js";

/**
 * Application-boundary composition. Multi-module writes run through the
 * unit-of-work port. This is not an eighth domain module.
 */
export type ApplicationBoundary = {
  ports: CorePorts;
};

export function createApplicationBoundary(ports: CorePorts): ApplicationBoundary {
  return { ports };
}
