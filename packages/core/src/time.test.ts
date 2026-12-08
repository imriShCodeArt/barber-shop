import assert from "node:assert/strict";
import { test } from "node:test";
import { zonedLocalToUtc, zonedParts } from "./time.js";

test("converts America/New_York winter local time to UTC", () => {
  const instant = zonedLocalToUtc("America/New_York", 2026, 12, 14, 10, 0);
  assert.equal(instant.toISOString(), "2026-12-14T15:00:00.000Z");
  assert.equal(zonedParts(instant, "America/New_York").weekday, 1);
});

test("rejects nonexistent and ambiguous America/New_York local times", () => {
  assert.throws(() => zonedLocalToUtc("America/New_York", 2026, 3, 8, 2, 30), /nonexistent or ambiguous local time/);
  assert.throws(() => zonedLocalToUtc("America/New_York", 2026, 11, 1, 1, 30), /nonexistent or ambiguous local time/);
  assert.equal(zonedLocalToUtc("America/New_York", 2026, 3, 8, 3, 0).toISOString(), "2026-03-08T07:00:00.000Z");
});
