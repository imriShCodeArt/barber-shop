import assert from "node:assert/strict";
import { test } from "node:test";
import { generateGuestSecret, hashGuestSecret } from "./guest-secret.js";

test("hashes guest secrets without storing plaintext", () => {
  const secret = generateGuestSecret();
  const hash = hashGuestSecret(secret);
  assert.notEqual(hash, secret);
  assert.equal(hash, hashGuestSecret(secret));
  assert.notEqual(hash, hashGuestSecret(`${secret}x`));
});
