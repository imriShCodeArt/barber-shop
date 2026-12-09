import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { LocalIdentity } from "../identity.js";
import { loadSyntheticFixtures } from "./load-fixtures.js";
import { migrate } from "./migrate.js";
import { openTestSchema, testDatabaseUrl, type IsolatedSchema } from "./schema.js";
import { createPostgresUnitOfWork, currentClient } from "./unit-of-work.js";

const databaseUrl = testDatabaseUrl();
const skip = !databaseUrl;

let isolated: IsolatedSchema | undefined;

before(async () => {
  if (!databaseUrl) {
    return;
  }
  isolated = await openTestSchema(databaseUrl);
  await migrate(isolated.pool);
});

after(async () => {
  await isolated?.close();
});

function pool(): NonNullable<typeof isolated>["pool"] {
  if (!isolated) {
    throw new Error("test schema was not opened");
  }
  return isolated.pool;
}

test("migrates and loads synthetic fixtures", { skip }, async () => {
  assert.ok(isolated);
  await loadSyntheticFixtures(pool());
  const businesses = await pool().query("SELECT name FROM businesses");
  assert.equal(businesses.rows[0]?.["name"], "Example Cuts");
});

test("unit of work rolls back on failure", { skip }, async () => {
  assert.ok(isolated);
  const unitOfWork = createPostgresUnitOfWork(pool());
  const id = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
  await assert.rejects(
    unitOfWork.execute(async () => {
      await currentClient(pool()).query(
        `INSERT INTO businesses (id, name, time_zone, currency, slot_interval_minutes, booking_horizon_days)
         VALUES ($1, 'Rollback Shop', 'UTC', 'USD', 15, 60)`,
        [id],
      );
      throw new Error("boom");
    }),
  );
  const found = await pool().query("SELECT 1 FROM businesses WHERE id = $1", [id]);
  assert.equal(found.rowCount, 0);
});

test("rejects overlapping occupancy and allows adjacent intervals", { skip }, async () => {
  assert.ok(isolated);
  const businessId = "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
  const workerA = "cccccccc-cccc-cccc-cccc-cccccccccccc";
  const workerB = "dddddddd-dddd-dddd-dddd-dddddddddddd";
  const customerId = "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee";
  await pool().query(
    `INSERT INTO businesses (id, name, time_zone, currency, slot_interval_minutes, booking_horizon_days)
     VALUES ($1, 'Overlap Shop', 'UTC', 'USD', 15, 60)`,
    [businessId],
  );
  await pool().query(
    `INSERT INTO workers (id, business_id, display_name) VALUES ($1, $2, 'A'), ($3, $2, 'B')`,
    [workerA, businessId, workerB],
  );
  await pool().query(`INSERT INTO customers (id, business_id, name, contact) VALUES ($1, $2, 'Casey Client', 'casey@example.test')`, [
    customerId,
    businessId,
  ]);

  async function book(appointmentId: string, workerId: string, start: string, end: string): Promise<void> {
    await pool().query(
      `INSERT INTO appointments (id, business_id, customer_id, channel, status, created_at)
       VALUES ($1, $2, $3, 'online', 'confirmed', now())`,
      [appointmentId, businessId, customerId],
    );
    await pool().query(
      `INSERT INTO appointment_occupancy (appointment_id, business_id, worker_id, slot)
       VALUES ($1, $2, $3, tstzrange($4::timestamptz, $5::timestamptz, '[)'))`,
      [appointmentId, businessId, workerId, start, end],
    );
  }

  await book("11111111-0000-0000-0000-000000000001", workerA, "2026-06-01T10:00:00Z", "2026-06-01T10:30:00Z");
  await assert.rejects(
    book("11111111-0000-0000-0000-000000000002", workerA, "2026-06-01T10:15:00Z", "2026-06-01T10:45:00Z"),
  );
  await book("11111111-0000-0000-0000-000000000003", workerA, "2026-06-01T10:30:00Z", "2026-06-01T11:00:00Z");
  await book("11111111-0000-0000-0000-000000000004", workerB, "2026-06-01T10:00:00Z", "2026-06-01T10:30:00Z");
});

test("local identity stores a hash and authenticates", { skip }, async () => {
  assert.ok(isolated);
  const identity = new LocalIdentity(pool());
  const id = await identity.register({ login: "owner@example.test", password: "example-owner-pass" });
  assert.equal(await identity.authenticate({ login: "owner@example.test", password: "example-owner-pass" }), id);
  assert.equal(await identity.authenticate({ login: "owner@example.test", password: "wrong" }), undefined);
  const stored = await pool().query("SELECT password_hash FROM user_identities WHERE id = $1", [id]);
  assert.notEqual(stored.rows[0]?.["password_hash"], "example-owner-pass");
});

test("a recovery code can change a password only once and revokes existing sessions", { skip }, async () => {
  const identity = new LocalIdentity(pool());
  const login = "recovery@example.test";
  const userId = await identity.register({ login, password: "example-original-pass" });
  const sessionId = await identity.openSession(userId);
  const now = new Date("2026-12-09T12:00:00Z");
  const secret = await identity.beginAccountRecovery({ login, now, expiresAt: new Date(+now + 60_000) });
  assert.ok(secret);
  const passwords = ["replacement-example-one", "replacement-example-two"];
  const results = await Promise.all(passwords.map((newPassword) => identity.completeAccountRecovery({ login, secret, newPassword, now })));
  assert.equal(results.filter(Boolean).length, 1);
  assert.equal(await identity.resolveSession(sessionId), undefined);
  for (const [index, password] of passwords.entries()) {
    assert.equal(await identity.authenticate({ login, password }), results[index] ? userId : undefined);
  }
});
