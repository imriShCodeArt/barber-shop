import assert from "node:assert/strict";
import { test } from "node:test";
import { addMoney, parseMoney } from "./money.js";

test("adds decimal money without floating point", () => {
  assert.equal(addMoney("10.10", "0.20"), "10.3");
  assert.equal(addMoney("0", "1.5"), "1.5");
});

test("rejects negative and malformed amounts", () => {
  assert.throws(() => parseMoney("-1"));
  assert.throws(() => parseMoney("01.00"));
  assert.throws(() => parseMoney("1.00000"));
});
