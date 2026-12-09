import {
  ValidationError,
  type AppointmentAccessRecord,
  type AppointmentRecord,
  type AppointmentSnapshot,
  type CustomerRecord,
  type OccupiedInterval,
  type OperationalStore,
  type RevisionServiceRecord,
  type StaffAccessRecord,
} from "@barber-shop/core";
import type { Pool, QueryResultRow } from "pg";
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

type ExceptionRow = {
  local_date: string;
  is_disruption: boolean;
  start_local: string | null;
  end_local: string | null;
  is_break: boolean | null;
};

async function listExceptionRows(
  queryable: { query: Pool["query"] },
  workerId: string,
  localDate?: string,
): Promise<ExceptionRow[]> {
  const result = await queryable.query<ExceptionRow & QueryResultRow>(
    `SELECT to_char(e.local_date, 'YYYY-MM-DD') AS local_date, e.is_disruption,
            to_char(h.start_local, 'HH24:MI') AS start_local,
            to_char(h.end_local, 'HH24:MI') AS end_local,
            h.is_break
     FROM schedule_exceptions e
     LEFT JOIN schedule_exception_hours h ON h.exception_id = e.id
     WHERE e.worker_id = $1
       AND ($2::date IS NULL OR e.local_date = $2::date)
     ORDER BY e.local_date, h.start_local`,
    [workerId, localDate ?? null],
  );
  return result.rows;
}

async function readAppointment(
  queryable: { query: Pool["query"] },
  id: string,
  lock: boolean,
): Promise<AppointmentRecord | undefined> {
  const result = await queryable.query<
    QueryResultRow & {
      id: string;
      business_id: string;
      customer_id: string;
      channel: AppointmentRecord["channel"];
      status: AppointmentRecord["status"];
      unserved_reason: string | null;
      created_at: Date | string;
      current_revision_id: string | null;
    }
  >(
    `SELECT id, business_id, customer_id, channel, status, unserved_reason, created_at, current_revision_id
     FROM appointments WHERE id = $1${lock ? " FOR UPDATE" : ""}`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    return undefined;
  }
  return {
    id: row.id,
    businessId: row.business_id,
    customerId: row.customer_id,
    channel: row.channel,
    status: row.status,
    unservedReason: row.unserved_reason ?? undefined,
    createdAt: asDate(row.created_at),
    currentRevisionId: row.current_revision_id ?? undefined,
  };
}

type SnapshotRow = {
  id: string;
  business_id: string;
  customer_id: string;
  channel: AppointmentRecord["channel"];
  status: AppointmentRecord["status"];
  unserved_reason: string | null;
  created_at: Date | string;
  current_revision_id: string;
  revision_id: string;
  revision_number: number;
  worker_id: string;
  scheduled_start: Date | string;
  currency: string;
  occupied_start: Date | string | null;
  occupied_end: Date | string | null;
};

async function readSnapshots(
  queryable: { query: Pool["query"] },
  filter: { businessId?: string; appointmentId?: string; workerId?: string; customerId?: string },
): Promise<AppointmentSnapshot[]> {
  const result = await queryable.query<SnapshotRow & QueryResultRow>(
    `SELECT a.id, a.business_id, a.customer_id, a.channel, a.status, a.unserved_reason, a.created_at,
            a.current_revision_id, r.id AS revision_id, r.revision_number, r.worker_id, r.scheduled_start, r.currency,
            lower(o.slot) AS occupied_start, upper(o.slot) AS occupied_end
     FROM appointments a
     JOIN appointment_revisions r ON r.id = a.current_revision_id AND r.business_id = a.business_id
     LEFT JOIN appointment_occupancy o ON o.appointment_id = a.id
     WHERE ($1::uuid IS NULL OR a.business_id = $1)
       AND ($2::uuid IS NULL OR a.id = $2)
       AND ($3::uuid IS NULL OR r.worker_id = $3)
       AND ($4::uuid IS NULL OR a.customer_id = $4)`,
    [filter.businessId ?? null, filter.appointmentId ?? null, filter.workerId ?? null, filter.customerId ?? null],
  );
  const snapshots: AppointmentSnapshot[] = [];
  for (const row of result.rows) {
    const services = await queryable.query<{
      service_id: string;
      position: number;
      agreed_price: string;
      agreed_duration_seconds: number;
    }>(
      `SELECT service_id, position, agreed_price::text AS agreed_price, agreed_duration_seconds
       FROM appointment_services WHERE revision_id = $1 ORDER BY position`,
      [row.revision_id],
    );
    const items: RevisionServiceRecord[] = services.rows.map((item) => ({
      serviceId: item.service_id,
      position: item.position,
      agreedPrice: item.agreed_price,
      agreedDurationSeconds: item.agreed_duration_seconds,
    }));
    const duration = items.reduce((sum, item) => sum + item.agreedDurationSeconds, 0);
    const scheduledStart = asDate(row.scheduled_start);
    snapshots.push({
      appointment: {
        id: row.id,
        businessId: row.business_id,
        customerId: row.customer_id,
        channel: row.channel,
        status: row.status,
        unservedReason: row.unserved_reason ?? undefined,
        createdAt: asDate(row.created_at),
        currentRevisionId: row.current_revision_id,
      },
      revision: {
        id: row.revision_id,
        businessId: row.business_id,
        appointmentId: row.id,
        revisionNumber: row.revision_number,
        workerId: row.worker_id,
        scheduledStart,
        currency: row.currency,
      },
      services: items,
      workerId: row.worker_id,
      start: row.occupied_start ? asDate(row.occupied_start) : scheduledStart,
      end: row.occupied_end ? asDate(row.occupied_end) : new Date(scheduledStart.getTime() + duration * 1000),
    });
  }
  return snapshots;
}

function mapCustomer(row: {
  id: string;
  business_id: string;
  name: string;
  contact: string;
  user_identity_id: string | null;
}): CustomerRecord {
  return {
    id: row.id,
    businessId: row.business_id,
    name: row.name,
    contact: row.contact,
    userIdentityId: row.user_identity_id ?? undefined,
  };
}

function mapAccess(row: {
  id: string;
  business_id: string;
  appointment_id: string;
  secret_hash: string;
  expires_at: Date | string;
  revoked_at: Date | string | null;
  created_at: Date | string;
}): AppointmentAccessRecord {
  return {
    id: row.id,
    businessId: row.business_id,
    appointmentId: row.appointment_id,
    secretHash: row.secret_hash,
    expiresAt: asDate(row.expires_at),
    revokedAt: row.revoked_at ? asDate(row.revoked_at) : undefined,
    createdAt: asDate(row.created_at),
  };
}

function groupExceptions(rows: ExceptionRow[]): {
  localDate: string;
  isDisruption: boolean;
  intervals: { startLocal: string; endLocal: string; isBreak: boolean }[];
}[] {
  const grouped = new Map<string, { localDate: string; isDisruption: boolean; intervals: { startLocal: string; endLocal: string; isBreak: boolean }[] }>();
  for (const row of rows) {
    let record = grouped.get(row.local_date);
    if (!record) {
      record = { localDate: row.local_date, isDisruption: row.is_disruption, intervals: [] };
      grouped.set(row.local_date, record);
    }
    if (row.start_local && row.end_local && row.is_break !== null) {
      record.intervals.push({
        startLocal: asLocalTime(row.start_local),
        endLocal: asLocalTime(row.end_local),
        isBreak: row.is_break,
      });
    }
  }
  return [...grouped.values()];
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
      await this.replaceWeekdayIntervals({
        businessId: input.businessId,
        workerId: input.workerId,
        weekday: input.weekday,
        intervals: [{ id: input.id, startLocal: input.startLocal, endLocal: input.endLocal, isBreak: false }],
      });
    },
    async replaceWeekdayIntervals(input) {
      await db().query("DELETE FROM working_hours WHERE worker_id = $1 AND weekday = $2", [input.workerId, input.weekday]);
      for (const interval of input.intervals) {
        await db().query(
          `INSERT INTO working_hours (id, business_id, worker_id, weekday, start_local, end_local, is_break)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [interval.id, input.businessId, input.workerId, input.weekday, interval.startLocal, interval.endLocal, interval.isBreak],
        );
      }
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
    async getScheduleException(workerId, localDate) {
      const rows = await listExceptionRows(db(), workerId, localDate);
      return groupExceptions(rows)[0];
    },
    async listScheduleExceptions(workerId) {
      return groupExceptions(await listExceptionRows(db(), workerId));
    },
    async upsertScheduleException(input) {
      await db().query(
        `DELETE FROM schedule_exception_hours
         WHERE exception_id IN (
           SELECT id FROM schedule_exceptions WHERE worker_id = $1 AND local_date = $2::date
         )`,
        [input.workerId, input.localDate],
      );
      await db().query("DELETE FROM schedule_exceptions WHERE worker_id = $1 AND local_date = $2::date", [
        input.workerId,
        input.localDate,
      ]);
      await db().query(
        `INSERT INTO schedule_exceptions (id, business_id, worker_id, local_date, is_disruption)
         VALUES ($1, $2, $3, $4::date, $5)`,
        [input.id, input.businessId, input.workerId, input.localDate, input.isDisruption],
      );
      for (const interval of input.intervals) {
        await db().query(
          `INSERT INTO schedule_exception_hours (id, business_id, exception_id, start_local, end_local, is_break)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [interval.id, input.businessId, input.id, interval.startLocal, interval.endLocal, interval.isBreak],
        );
      }
    },
    async clearScheduleException(workerId, localDate) {
      await db().query(
        `DELETE FROM schedule_exception_hours
         WHERE exception_id IN (
           SELECT id FROM schedule_exceptions WHERE worker_id = $1 AND local_date = $2::date
         )`,
        [workerId, localDate],
      );
      await db().query("DELETE FROM schedule_exceptions WHERE worker_id = $1 AND local_date = $2::date", [workerId, localDate]);
    },
    async insertClosure(row) {
      await db().query(
        `INSERT INTO business_closures (id, business_id, start_at, end_at, is_disruption)
         VALUES ($1, $2, $3, $4, $5)`,
        [row.id, row.businessId, row.start, row.end, row.isDisruption],
      );
    },
    async listClosures(businessId) {
      const result = await db().query<{ id: string; business_id: string; start: Date | string; end: Date | string; is_disruption: boolean }>(
        `SELECT id, business_id, start_at AS start, end_at AS end, is_disruption
         FROM business_closures WHERE business_id = $1 ORDER BY start_at`,
        [businessId],
      );
      return result.rows.map((row) => ({
        id: row.id,
        businessId: row.business_id,
        start: asDate(row.start),
        end: asDate(row.end),
        isDisruption: row.is_disruption,
      }));
    },
    async listReservedOccupancy(businessId) {
      const result = await db().query<{
        appointment_id: string;
        business_id: string;
        worker_id: string;
        start: Date | string;
        end: Date | string;
      }>(
        `SELECT appointment_id, business_id, worker_id, lower(slot) AS start, upper(slot) AS end
         FROM appointment_occupancy WHERE business_id = $1`,
        [businessId],
      );
      return result.rows.map((row) => ({
        appointmentId: row.appointment_id,
        businessId: row.business_id,
        workerId: row.worker_id,
        start: asDate(row.start),
        end: asDate(row.end),
      }));
    },
    async listConfirmedOccupancy(businessId) {
      const result = await db().query<{
        appointment_id: string;
        business_id: string;
        worker_id: string;
        start: Date | string;
        end: Date | string;
      }>(
        `SELECT o.appointment_id, o.business_id, o.worker_id, lower(o.slot) AS start, upper(o.slot) AS end
         FROM appointment_occupancy o
         JOIN appointments a ON a.id = o.appointment_id AND a.business_id = o.business_id
         WHERE o.business_id = $1 AND a.status = 'confirmed'`,
        [businessId],
      );
      return result.rows.map((row) => ({
        appointmentId: row.appointment_id,
        businessId: row.business_id,
        workerId: row.worker_id,
        start: asDate(row.start),
        end: asDate(row.end),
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
      await db().query(
        `INSERT INTO customers (id, business_id, name, contact, user_identity_id) VALUES ($1, $2, $3, $4, $5)`,
        [row.id, row.businessId, row.name, row.contact, row.userIdentityId ?? null],
      );
    },
    async getCustomer(id) {
      const result = await db().query<{
        id: string;
        business_id: string;
        name: string;
        contact: string;
        user_identity_id: string | null;
      }>("SELECT id, business_id, name, contact, user_identity_id FROM customers WHERE id = $1", [id]);
      const row = result.rows[0];
      return row ? mapCustomer(row) : undefined;
    },
    async updateCustomer(row) {
      await db().query(
        `UPDATE customers SET name = $1, contact = $2, user_identity_id = $3 WHERE id = $4 AND business_id = $5`,
        [row.name, row.contact, row.userIdentityId ?? null, row.id, row.businessId],
      );
    },
    async searchCustomers(businessId, query) {
      const result = await db().query<{
        id: string;
        business_id: string;
        name: string;
        contact: string;
        user_identity_id: string | null;
      }>(
        `SELECT id, business_id, name, contact, user_identity_id
         FROM customers
         WHERE business_id = $1
           AND (strpos(lower(name), lower($2)) > 0 OR strpos(lower(contact), lower($2)) > 0)
         ORDER BY name, id`,
        [businessId, query],
      );
      return result.rows.map((row) => mapCustomer(row));
    },
    async listLinkedCustomers(businessId, userIdentityId) {
      const result = await db().query<{
        id: string;
        business_id: string;
        name: string;
        contact: string;
        user_identity_id: string | null;
      }>(
        `SELECT id, business_id, name, contact, user_identity_id
         FROM customers WHERE business_id = $1 AND user_identity_id = $2 ORDER BY id`,
        [businessId, userIdentityId],
      );
      return result.rows.map((row) => mapCustomer(row));
    },
    async insertAppointment(row) {
      await db().query(
        `INSERT INTO appointments (id, business_id, customer_id, channel, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [row.id, row.businessId, row.customerId, row.channel, row.status, row.createdAt],
      );
    },
    async getAppointment(id) {
      return readAppointment(db(), id, false);
    },
    async lockAppointment(id) {
      return readAppointment(db(), id, true);
    },
    async updateAppointmentStatus(appointmentId, businessId, status, unservedReason) {
      await db().query(
        `UPDATE appointments SET status = $1, unserved_reason = $2 WHERE id = $3 AND business_id = $4`,
        [status, status === "unserved" ? unservedReason : null, appointmentId, businessId],
      );
    },
    async listAppointmentSnapshots(input) {
      return readSnapshots(db(), input);
    },
    async getAppointmentSnapshot(appointmentId) {
      const rows = await readSnapshots(db(), { appointmentId });
      return rows[0];
    },
    async insertAppointmentAccess(row) {
      await db().query(
        `INSERT INTO appointment_access (id, business_id, appointment_id, secret_hash, expires_at, revoked_at, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [row.id, row.businessId, row.appointmentId, row.secretHash, row.expiresAt, row.revokedAt ?? null, row.createdAt],
      );
    },
    async findAppointmentAccessByHash(secretHash) {
      const result = await db().query<{
        id: string;
        business_id: string;
        appointment_id: string;
        secret_hash: string;
        expires_at: Date | string;
        revoked_at: Date | string | null;
        created_at: Date | string;
      }>(
        `SELECT id, business_id, appointment_id, secret_hash, expires_at, revoked_at, created_at
         FROM appointment_access WHERE secret_hash = $1 ORDER BY created_at DESC LIMIT 1`,
        [secretHash],
      );
      const row = result.rows[0];
      return row ? mapAccess(row) : undefined;
    },
    async listAppointmentAccess(appointmentId) {
      const result = await db().query<{
        id: string;
        business_id: string;
        appointment_id: string;
        secret_hash: string;
        expires_at: Date | string;
        revoked_at: Date | string | null;
        created_at: Date | string;
      }>(
        `SELECT id, business_id, appointment_id, secret_hash, expires_at, revoked_at, created_at
         FROM appointment_access WHERE appointment_id = $1 ORDER BY created_at`,
        [appointmentId],
      );
      return result.rows.map((row) => mapAccess(row));
    },
    async revokeActiveAppointmentAccess(appointmentId, revokedAt) {
      await db().query(
        `UPDATE appointment_access SET revoked_at = $2 WHERE appointment_id = $1 AND revoked_at IS NULL`,
        [appointmentId, revokedAt],
      );
    },
    async getRevision(id) {
      const result = await db().query<{
        id: string;
        business_id: string;
        appointment_id: string;
        revision_number: number;
        worker_id: string;
        scheduled_start: Date | string;
        currency: string;
      }>(
        `SELECT id, business_id, appointment_id, revision_number, worker_id, scheduled_start, currency
         FROM appointment_revisions WHERE id = $1`,
        [id],
      );
      const row = result.rows[0];
      if (!row) {
        return undefined;
      }
      return {
        id: row.id,
        businessId: row.business_id,
        appointmentId: row.appointment_id,
        revisionNumber: row.revision_number,
        workerId: row.worker_id,
        scheduledStart: asDate(row.scheduled_start),
        currency: row.currency,
      };
    },
    async listRevisionServices(revisionId) {
      const result = await db().query<{
        service_id: string;
        position: number;
        agreed_price: string;
        agreed_duration_seconds: number;
      }>(
        `SELECT service_id, position, agreed_price::text AS agreed_price, agreed_duration_seconds
         FROM appointment_services WHERE revision_id = $1 ORDER BY position`,
        [revisionId],
      );
      return result.rows.map((row) => ({
        serviceId: row.service_id,
        position: row.position,
        agreedPrice: row.agreed_price,
        agreedDurationSeconds: row.agreed_duration_seconds,
      }));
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
    async deleteOccupancy(appointmentId) {
      await db().query("DELETE FROM appointment_occupancy WHERE appointment_id = $1", [appointmentId]);
    },
    async findIdempotency(businessId, key) {
      const result = await db().query<{ command: "book" | "amend" | "cancel" | "outcome"; appointment_id: string | null }>(
        `SELECT command, appointment_id FROM command_idempotency WHERE business_id = $1 AND idempotency_key = $2`,
        [businessId, key],
      );
      const row = result.rows[0];
      if (!row?.appointment_id) {
        return undefined;
      }
      return { command: row.command, appointmentId: row.appointment_id };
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
