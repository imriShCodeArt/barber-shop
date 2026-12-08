import assert from "node:assert/strict";
import { test } from "node:test";
import { zonedLocalToUtc, zonedParts } from "./time.js";

test("converts America/New_York winter local time to UTC", () => {
  const instant = zonedLocalToUtc("America/New_York", 2026, 12, 14, 10, 0);
  assert.equal(instant.toISOString(), "2026-12-14T15:00:00.000Z");
  assert.equal(zonedParts(instant, "America/New_York").weekday, 1);
});
