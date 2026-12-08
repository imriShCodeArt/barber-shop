import assert from "node:assert/strict";
import { test } from "node:test";
import { zonedLocalToUtc } from "../../time.js";
import { listCandidateStarts } from "./candidates.js";

const timeZone = "America/New_York";
const workerId = "w1";
const hours = [{ weekday: 1, startLocal: "09:00", endLocal: "17:00", isBreak: false }];

test("lists future Monday slot starts without reserving occupancy", () => {
  const now = new Date("2026-12-08T12:00:00.000Z");
  const starts = listCandidateStarts({
    localDate: "2026-12-14",
    timeZone,
    slotIntervalMinutes: 15,
    durationSeconds: 1800,
    hours,
    occupied: [],
    workerId,
    now,
  });
  assert.equal(starts[0]?.toISOString(), zonedLocalToUtc(timeZone, 2026, 12, 14, 9, 0).toISOString());
  assert.equal(starts.at(-1)?.toISOString(), zonedLocalToUtc(timeZone, 2026, 12, 14, 16, 30).toISOString());
  assert.equal(starts.length, 31);
});

test("omits a start that overlaps supplied occupancy", () => {
  const now = new Date("2026-12-08T12:00:00.000Z");
  const blockedStart = zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 0);
  const starts = listCandidateStarts({
    localDate: "2026-12-14",
    timeZone,
    slotIntervalMinutes: 15,
    durationSeconds: 1800,
    hours,
    occupied: [{ workerId, start: blockedStart, end: zonedLocalToUtc(timeZone, 2026, 12, 14, 10, 30) }],
    workerId,
    now,
  });
  assert.equal(
    starts.some((start) => start.getTime() === blockedStart.getTime()),
    false,
  );
  assert.ok(starts.length < 31);
});
