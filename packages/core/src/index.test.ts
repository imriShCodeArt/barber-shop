import assert from "node:assert/strict";
import { test } from "node:test";
import { createApplicationBoundary, occupancyOverlaps } from "./index.js";
import type { CorePorts } from "./index.js";

test("public surface exports composition and overlap without adapters", () => {
  const ports = {
    clock: { now: () => new Date(0) },
    identity: {
      register: async () => "id",
      authenticate: async () => undefined,
    },
    entitlement: { verify: async () => ({ verified: false }) },
    guestDelivery: { deliver: async () => undefined },
    unitOfWork: { execute: async (work) => work() },
  } satisfies CorePorts;
  const app = createApplicationBoundary(ports);
  assert.equal(app.ports.clock.now().toISOString(), "1970-01-01T00:00:00.000Z");
  assert.equal(
    occupancyOverlaps(
      { workerId: "w", start: new Date(0), end: new Date(1) },
      { workerId: "w", start: new Date(1), end: new Date(2) },
    ),
    false,
  );
});
