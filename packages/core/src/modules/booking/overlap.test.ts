import assert from "node:assert/strict";
import { test } from "node:test";
import { occupancyOverlaps, type OccupiedInterval } from "./overlap.js";

const worker = "worker-1";
const other = "worker-2";

function interval(startHour: number, endHour: number, workerId = worker): OccupiedInterval {
  return {
    workerId,
    start: new Date(Date.UTC(2026, 5, 1, startHour, 0, 0)),
    end: new Date(Date.UTC(2026, 5, 1, endHour, 0, 0)),
  };
}

test("same worker overlapping intervals conflict", () => {
  assert.equal(occupancyOverlaps(interval(10, 11), interval(10, 12)), true);
  assert.equal(occupancyOverlaps(interval(10, 11), interval(10, 11)), true);
});

test("adjacent same-worker intervals do not conflict", () => {
  assert.equal(occupancyOverlaps(interval(10, 11), interval(11, 12)), false);
});

test("different workers may occupy the same time", () => {
  assert.equal(occupancyOverlaps(interval(10, 11), interval(10, 11, other)), false);
});
