import assert from "node:assert/strict";
import { test } from "node:test";
import { createBarberShopRuntime } from "./index.js";

test("reference app wires public core ports without importing module internals", async () => {
  const runtime = createBarberShopRuntime("postgresql://barber:barber@127.0.0.1:5433/barber_shop");
  try {
    assert.ok(runtime.app.ports.clock.now() instanceof Date);
    assert.ok(runtime.app.ports.unitOfWork);
    assert.ok(runtime.app.ports.store);
  } finally {
    await runtime.pool.end();
  }
});
