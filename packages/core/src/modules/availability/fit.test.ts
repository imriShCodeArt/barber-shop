import assert from "node:assert/strict";
import { test } from "node:test";
import { zonedLocalToUtc } from "../../time.js";
import { intervalFitsHours } from "./fit.js";
import { hoursForDate } from "./hours.js";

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

test("an exception replaces that day's weekly hours, including an empty day off", () => {
  const start = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 0);
  const end = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 30);
  const shortened = hoursForDate(hours, 1, [{ startLocal: "12:00", endLocal: "13:00", isBreak: false }]);
  assert.equal(intervalFitsHours({ start, end, timeZone, hours: shortened, occupied: [], workerId }), false);
  const midday = zonedLocalToUtc(timeZone, 2026, 12, 14, 12, 0);
  assert.equal(
    intervalFitsHours({
      start: midday,
      end: zonedLocalToUtc(timeZone, 2026, 12, 14, 12, 30),
      timeZone,
      hours: shortened,
      occupied: [],
      workerId,
    }),
    true,
  );
  const dayOff = hoursForDate(hours, 1, []);
  assert.equal(intervalFitsHours({ start, end, timeZone, hours: dayOff, occupied: [], workerId }), false);
});

test("a break or business closure blocks an otherwise open interval", () => {
  const start = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 0);
  const end = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 30);
  const withBreak = [...hours, { weekday: 1, startLocal: "10:00", endLocal: "10:30", isBreak: true }];
  assert.equal(intervalFitsHours({ start, end, timeZone, hours: withBreak, occupied: [], workerId }), false);
  assert.equal(
    intervalFitsHours({
      start,
      end,
      timeZone,
      hours,
      occupied: [],
      workerId,
      closures: [{ start, end }],
    }),
    false,
  );
});
