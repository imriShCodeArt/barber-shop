import assert from "node:assert/strict";
import { test } from "node:test";
import { DenialError, ValidationError } from "../../errors.js";
import { configureShop, createTestApp } from "../test-support.js";

test("registration does not grant staff and recovery replaces the password", async () => {
  const app = createTestApp();
  const registered = await app.registerAccount({ login: "guest@example.test", password: "example-owner-pass" });
  const shop = await configureShop(app);
  await assert.rejects(
    () => app.addService({ actorIdentityId: registered.userIdentityId, businessId: shop.businessId, name: "Trim", price: "10", durationSeconds: 900 }),
    DenialError,
  );
  const session = await app.signIn({ login: "guest@example.test", password: "example-owner-pass" });
  assert.equal(session?.userIdentityId, registered.userIdentityId);
  assert.ok(session);
  await app.signOut({ sessionId: session.sessionId });
  assert.equal(await app.authenticatedIdentity(session.sessionId), undefined);
  const recovery = await app.requestAccountRecovery({ login: "guest@example.test" });
  assert.ok(recovery);
  await app.completeAccountRecovery({
    login: "guest@example.test",
    secret: recovery.secret,
    newPassword: "replacement-pass",
  });
  assert.equal(await app.signIn({ login: "guest@example.test", password: "example-owner-pass" }), undefined);
  const next = await app.signIn({ login: "guest@example.test", password: "replacement-pass" });
  assert.equal(next?.userIdentityId, registered.userIdentityId);
  await assert.rejects(
    () => app.completeAccountRecovery({ login: "guest@example.test", secret: recovery.secret, newPassword: "another-pass-1" }),
    ValidationError,
  );
});
