import assert from "node:assert/strict";
import { test } from "node:test";
import { zonedLocalToUtc } from "../../time.js";
import { intervalFitsHours } from "./fit.js";

const timeZone = "America/New_York";
const workerId = "w1";
const hours = [{ weekday: 1, startLocal: "09:00", endLocal: "17:00", isBreak: false }];

test("fits a Monday morning interval inside weekly hours", () => {
  const start = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 0);
  const end = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 30);
  assert.equal(
    intervalFitsHours({ start, end, timeZone, hours, occupied: [], workerId }),
    true,
  );
});

test("rejects an interval that overlaps occupancy without writing", () => {
  const start = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 0);
  const end = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 30);
  assert.equal(
    intervalFitsHours({
      start,
      end,
      timeZone,
      hours,
      occupied: [{ workerId, start, end }],
      workerId,
    }),
    false,
  );
});
