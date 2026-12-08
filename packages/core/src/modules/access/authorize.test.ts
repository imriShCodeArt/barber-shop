import assert from "node:assert/strict";
import { test } from "node:test";
import { DenialError } from "../../errors.js";
import type { StaffAccessRecord } from "../../ports/store.js";
import { requireStaff } from "./authorize.js";

const owner: StaffAccessRecord = {
  id: "access-1",
  businessId: "b1",
  userIdentityId: "u1",
  role: "owner",
  appointmentScope: "business",
  workerId: undefined,
  revokedAt: undefined,
};

test("denies missing or revoked staff without naming a record", () => {
  assert.throws(() => requireStaff(undefined, "book"), DenialError);
  assert.throws(() => requireStaff({ ...owner, revokedAt: new Date(1) }, "configure"), DenialError);
  try {
    requireStaff(undefined, "book", "worker-1");
  } catch (error) {
    assert.ok(error instanceof DenialError);
    assert.equal(error.message, "not authorized");
    assert.equal(error.message.includes("worker-1"), false);
  }
});

test("owners may configure and book; own-worker staff may not configure another worker's book", () => {
  requireStaff(owner, "configure");
  requireStaff(owner, "book", "worker-1");
  const limited: StaffAccessRecord = {
    ...owner,
    role: "staff",
    appointmentScope: "own_worker",
    workerId: "worker-1",
  };
  assert.throws(() => requireStaff(limited, "configure"), DenialError);
  requireStaff(limited, "book", "worker-1");
  assert.throws(() => requireStaff(limited, "book", "worker-2"), DenialError);
});
