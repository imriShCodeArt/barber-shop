import {
  ValidationError,
  type OccupiedInterval,
  type OperationalStore,
  type StaffAccessRecord,
} from "@barber-shop/core";
import type { Pool } from "pg";
import { currentClient } from "./unit-of-work.js";

function pgCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return undefined;
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function asLocalTime(value: string): string {
  return value.slice(0, 5);
}

function mapStaff(row: {
  id: string;
  business_id: string;
  user_identity_id: string;
  role: "owner" | "staff";
  appointment_scope: "business" | "own_worker";
  worker_id: string | null;
  revoked_at: Date | null;
}): StaffAccessRecord {
  return {
    id: row.id,
    businessId: row.business_id,
    userIdentityId: row.user_identity_id,
    role: row.role,
    appointmentScope: row.appointment_scope,
    workerId: row.worker_id ?? undefined,
    revokedAt: row.revoked_at ?? undefined,
  };
}

export function createPostgresStore(pool: Pool): OperationalStore {
  const db = () => currentClient(pool);

  return {
    async insertBusiness(row) {
      await db().query(
        `INSERT INTO businesses (id, name, time_zone, currency, slot_interval_minutes, booking_horizon_days)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.id, row.name, row.timeZone, row.currency, row.slotIntervalMinutes, row.bookingHorizonDays],
      );
    },
    async getBusiness(id) {
      const result = await db().query<{
        id: string;
        name: string;
        time_zone: string;
        currency: string;
        slot_interval_minutes: number;
        booking_horizon_days: number;
      }>("SELECT id, name, time_zone, currency, slot_interval_minutes, booking_horizon_days FROM businesses WHERE id = $1", [id]);
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return {
        id: row.id,
        name: row.name,
        timeZone: row.time_zone,
        currency: row.currency,
        slotIntervalMinutes: row.slot_interval_minutes,
        bookingHorizonDays: row.booking_horizon_days,
      };
    },
    async updateBusiness(row) {
      await db().query(
        `UPDATE businesses
         SET name = $2, time_zone = $3, currency = $4, slot_interval_minutes = $5, booking_horizon_days = $6
         WHERE id = $1`,
        [row.id, row.name, row.timeZone, row.currency, row.slotIntervalMinutes, row.bookingHorizonDays],
      );
    },
    async countAppointments(businessId) {
      const result = await db().query<{ n: number }>(
        "SELECT count(*)::int AS n FROM appointments WHERE business_id = $1",
        [businessId],
      );
      return result.rows[0]?.n ?? 0;
    },
    async insertStaffAccess(row) {
      await db().query(
        `INSERT INTO staff_access (id, business_id, user_identity_id, role, appointment_scope, worker_id, revoked_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [row.id, row.businessId, row.userIdentityId, row.role, row.appointmentScope, row.workerId ?? null, row.revokedAt ?? null],
      );
    },
    async updateStaffAccess(row) {
      await db().query(
        `UPDATE staff_access
         SET role = $3, appointment_scope = $4, worker_id = $5, revoked_at = $6
         WHERE id = $1 AND business_id = $2`,
        [row.id, row.businessId, row.role, row.appointmentScope, row.workerId ?? null, row.revokedAt ?? null],
      );
    },
    async findStaffAccess(businessId, userIdentityId) {
      const result = await db().query<{
        id: string;
        business_id: string;
        user_identity_id: string;
        role: "owner" | "staff";
        appointment_scope: "business" | "own_worker";
        worker_id: string | null;
        revoked_at: Date | null;
      }>(
        `SELECT id, business_id, user_identity_id, role, appointment_scope, worker_id, revoked_at
         FROM staff_access WHERE business_id = $1 AND user_identity_id = $2`,
        [businessId, userIdentityId],
      );
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return mapStaff(row);
    },
    async lockActiveOwners(businessId) {
      const result = await db().query<{
        id: string;
        business_id: string;
        user_identity_id: string;
        role: "owner" | "staff";
        appointment_scope: "business" | "own_worker";
        worker_id: string | null;
        revoked_at: Date | null;
      }>(
        `SELECT id, business_id, user_identity_id, role, appointment_scope, worker_id, revoked_at
         FROM staff_access
         WHERE business_id = $1 AND role = 'owner' AND revoked_at IS NULL
         FOR UPDATE`,
        [businessId],
      );
      return result.rows.map(mapStaff);
    },
    async insertWorker(row) {
      await db().query(`INSERT INTO workers (id, business_id, display_name, active) VALUES ($1, $2, $3, $4)`, [
        row.id,
        row.businessId,
        row.displayName,
        row.active,
      ]);
    },
    async updateWorker(row) {
      await db().query(`UPDATE workers SET display_name = $2, active = $3 WHERE id = $1 AND business_id = $4`, [
        row.id,
        row.displayName,
        row.active,
        row.businessId,
      ]);
    },
    async getWorker(id) {
      const result = await db().query<{ id: string; business_id: string; display_name: string; active: boolean }>(
        "SELECT id, business_id, display_name, active FROM workers WHERE id = $1",
        [id],
      );
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return {
        id: row.id,
        businessId: row.business_id,
        displayName: row.display_name,
        active: row.active,
      };
    },
    async insertCategory(row) {
      await db().query(`INSERT INTO service_categories (id, business_id, name) VALUES ($1, $2, $3)`, [
        row.id,
        row.businessId,
        row.name,
      ]);
    },
    async getCategory(id) {
      const result = await db().query<{ id: string; business_id: string; name: string }>(
        "SELECT id, business_id, name FROM service_categories WHERE id = $1",
        [id],
      );
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return { id: row.id, businessId: row.business_id, name: row.name };
    },
    async insertService(row) {
      await db().query(
        `INSERT INTO services (id, business_id, category_id, name, default_price, default_duration_seconds, active)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [row.id, row.businessId, row.categoryId ?? null, row.name, row.defaultPrice, row.defaultDurationSeconds, row.active],
      );
    },
    async updateService(row) {
      await db().query(
        `UPDATE services
         SET category_id = $3, name = $4, default_price = $5, default_duration_seconds = $6, active = $7
         WHERE id = $1 AND business_id = $2`,
        [row.id, row.businessId, row.categoryId ?? null, row.name, row.defaultPrice, row.defaultDurationSeconds, row.active],
      );
    },
    async getService(id) {
      const result = await db().query<{
        id: string;
        business_id: string;
        category_id: string | null;
        name: string;
        default_price: string;
        default_duration_seconds: number;
        active: boolean;
      }>(
        "SELECT id, business_id, category_id, name, default_price::text, default_duration_seconds, active FROM services WHERE id = $1",
        [id],
      );
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return {
        id: row.id,
        businessId: row.business_id,
        categoryId: row.category_id ?? undefined,
        name: row.name,
        defaultPrice: row.default_price,
        defaultDurationSeconds: row.default_duration_seconds,
        active: row.active,
      };
    },
    async insertWorkerService(row) {
      await db().query(
        `INSERT INTO worker_services (id, business_id, worker_id, service_id, price_override, duration_override_seconds)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.id, row.businessId, row.workerId, row.serviceId, row.priceOverride ?? null, row.durationOverrideSeconds ?? null],
      );
    },
    async updateWorkerService(row) {
      await db().query(
        `UPDATE worker_services
         SET price_override = $3, duration_override_seconds = $4
         WHERE worker_id = $1 AND service_id = $2`,
        [row.workerId, row.serviceId, row.priceOverride ?? null, row.durationOverrideSeconds ?? null],
      );
    },
    async deleteWorkerService(workerId, serviceId) {
      await db().query("DELETE FROM worker_services WHERE worker_id = $1 AND service_id = $2", [workerId, serviceId]);
    },
    async getWorkerService(workerId, serviceId) {
      const result = await db().query<{
        worker_id: string;
        service_id: string;
        price_override: string | null;
        duration_override_seconds: number | null;
      }>(
        `SELECT worker_id, service_id, price_override::text, duration_override_seconds
         FROM worker_services WHERE worker_id = $1 AND service_id = $2`,
        [workerId, serviceId],
      );
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return {
        workerId: row.worker_id,
        serviceId: row.service_id,
        priceOverride: row.price_override ?? undefined,
        durationOverrideSeconds: row.duration_override_seconds ?? undefined,
      };
    },
    async listFutureConfirmedItems(businessId, now) {
      const result = await db().query<{
        appointment_id: string;
        worker_id: string;
        service_id: string;
        agreed_price: string;
        agreed_duration_seconds: number;
      }>(
        `SELECT a.id AS appointment_id, r.worker_id, s.service_id, s.agreed_price::text, s.agreed_duration_seconds
         FROM appointments a
         JOIN appointment_revisions r ON r.id = a.current_revision_id AND r.business_id = a.business_id
         JOIN appointment_services s ON s.revision_id = r.id AND s.business_id = a.business_id
         WHERE a.business_id = $1 AND a.status = 'confirmed' AND r.scheduled_start > $2`,
        [businessId, now],
      );
      return result.rows.map((row) => ({
        appointmentId: row.appointment_id,
        workerId: row.worker_id,
        serviceId: row.service_id,
        agreedPrice: row.agreed_price,
        agreedDurationSeconds: row.agreed_duration_seconds,
      }));
    },
    async replaceWeeklyHours(input) {
      await db().query("DELETE FROM working_hours WHERE worker_id = $1 AND weekday = $2", [input.workerId, input.weekday]);
      await db().query(
        `INSERT INTO working_hours (id, business_id, worker_id, weekday, start_local, end_local, is_break)
         VALUES ($1, $2, $3, $4, $5, $6, false)`,
        [input.id, input.businessId, input.workerId, input.weekday, input.startLocal, input.endLocal],
      );
    },
    async listWorkingHours(workerId) {
      const result = await db().query<{
        weekday: number;
        start_local: string;
        end_local: string;
        is_break: boolean;
      }>(
        `SELECT weekday, to_char(start_local, 'HH24:MI') AS start_local, to_char(end_local, 'HH24:MI') AS end_local, is_break
         FROM working_hours WHERE worker_id = $1`,
        [workerId],
      );
      return result.rows.map((row) => ({
        weekday: row.weekday,
        startLocal: asLocalTime(row.start_local),
        endLocal: asLocalTime(row.end_local),
        isBreak: row.is_break,
      }));
    },
    async listOccupancy(workerId) {
      const result = await db().query<{ worker_id: string; start: Date | string; end: Date | string }>(
        `SELECT worker_id, lower(slot) AS start, upper(slot) AS end
         FROM appointment_occupancy WHERE worker_id = $1`,
        [workerId],
      );
      return result.rows.map(
        (row) =>
          ({
            workerId: row.worker_id,
            start: asDate(row.start),
            end: asDate(row.end),
          }) satisfies OccupiedInterval,
      );
    },
    async insertCustomer(row) {
      await db().query(`INSERT INTO customers (id, business_id, name, contact) VALUES ($1, $2, $3, $4)`, [
        row.id,
        row.businessId,
        row.name,
        row.contact,
      ]);
    },
    async insertAppointment(row) {
      await db().query(
        `INSERT INTO appointments (id, business_id, customer_id, channel, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.id, row.businessId, row.customerId, row.channel, row.status, row.createdAt],
      );
    },
    async insertRevision(row) {
      await db().query(
        `INSERT INTO appointment_revisions
         (id, business_id, appointment_id, revision_number, worker_id, scheduled_start, currency)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [row.id, row.businessId, row.appointmentId, row.revisionNumber, row.workerId, row.scheduledStart, row.currency],
      );
    },
    async insertAppointmentService(row) {
      await db().query(
        `INSERT INTO appointment_services
         (id, business_id, revision_id, service_id, position, agreed_price, agreed_duration_seconds)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [row.id, row.businessId, row.revisionId, row.serviceId, row.position, row.agreedPrice, row.agreedDurationSeconds],
      );
    },
    async setCurrentRevision(appointmentId, businessId, revisionId) {
      await db().query(`UPDATE appointments SET current_revision_id = $1 WHERE id = $2 AND business_id = $3`, [
        revisionId,
        appointmentId,
        businessId,
      ]);
    },
    async insertOccupancy(row) {
      try {
        await db().query(
          `INSERT INTO appointment_occupancy (appointment_id, business_id, worker_id, slot)
           VALUES ($1, $2, $3, tstzrange($4::timestamptz, $5::timestamptz, '[)'))`,
          [row.appointmentId, row.businessId, row.workerId, row.start.toISOString(), row.end.toISOString()],
        );
      } catch (error) {
        if (pgCode(error) === "23P01") {
          throw new ValidationError("time is not available");
        }
        throw error;
      }
    },
    async findIdempotency(businessId, key) {
      const result = await db().query<{ appointment_id: string | null }>(
        `SELECT appointment_id FROM command_idempotency WHERE business_id = $1 AND idempotency_key = $2`,
        [businessId, key],
      );
      return result.rows[0]?.appointment_id ?? undefined;
    },
    async insertIdempotency(row) {
      await db().query(
        `INSERT INTO command_idempotency (business_id, idempotency_key, command, appointment_id)
         VALUES ($1, $2, $3, $4)`,
        [row.businessId, row.key, row.command, row.appointmentId],
      );
    },
  };
}
