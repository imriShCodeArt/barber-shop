import { DenialError, ValidationError } from "../errors.js";
import { requireStaff } from "../modules/access/authorize.js";
import { formatLocalDate, localDateDiffDays, zonedParts } from "../time.js";
import { assertLocalDate, assertOutcome, assertText, assertUnservedReason } from "./checks.js";
import type { BoundaryShared } from "./shared.js";
import type { ApplicationBoundary, AppointmentDetails } from "./types.js";

function byStart(a: AppointmentDetails, b: AppointmentDetails): number {
  const delta = a.start.getTime() - b.start.getTime();
  return delta === 0 ? a.appointmentId.localeCompare(b.appointmentId) : delta;
}

export function accessUseCases(shared: BoundaryShared): Pick<
  ApplicationBoundary,
  | "listAppointments"
  | "recordOutcome"
  | "retrieveGuestAppointment"
  | "readAppointment"
  | "revokeGuestAccess"
  | "recoverGuestAccess"
  | "searchCustomers"
  | "correctCustomer"
  | "listCustomerAppointments"
  | "listMyAppointments"
  | "linkGuestCustomer"
> {
  const { ports, requireWorker, issueGuestGrant, activeGuestGrant, authorizeAppointmentActor, describeAppointment, requireAppointment } = shared;
  return {
    async listAppointments(input) {
      const from = assertLocalDate(input.fromLocalDate);
      const to = assertLocalDate(input.toLocalDate);
      if (localDateDiffDays(from, to) < 0) {
        throw new ValidationError("invalid date range");
      }
      const access = await ports.store.findStaffAccess(input.businessId, input.actorIdentityId);
      if (!access || access.revokedAt) {
        throw new DenialError();
      }
      let workerId = input.workerId;
      if (access.appointmentScope === "own_worker") {
        if (!access.workerId || (input.workerId && input.workerId !== access.workerId)) {
          throw new DenialError();
        }
        workerId = access.workerId;
      } else if (input.workerId) {
        await requireWorker(input.businessId, input.workerId);
      }
      requireStaff(access, "book", workerId);
      const business = await ports.store.getBusiness(input.businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      const fromKey = formatLocalDate(from);
      const toKey = formatLocalDate(to);
      const snapshots = await ports.store.listAppointmentSnapshots({ businessId: input.businessId, workerId });
      const visible = snapshots.filter((row) => {
        const localDate = formatLocalDate(zonedParts(row.start, business.timeZone));
        return fromKey <= localDate && localDate <= toKey;
      });
      const details = await Promise.all(visible.map((row) => describeAppointment(row, "staff")));
      return details.sort(byStart);
    },
    async recordOutcome(input) {
      const outcome = assertOutcome(input.outcome);
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing && (existing.command !== "outcome" || existing.appointmentId !== input.appointmentId)) {
          throw new ValidationError("idempotency key already used");
        }
        const appointment = await requireAppointment(input.businessId, input.appointmentId, true);
        const revision = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
        const viewer = await authorizeAppointmentActor({
          actorIdentityId: input.actorIdentityId,
          appointment,
          workerId: revision?.workerId,
        });
        if (viewer !== "staff") {
          throw new DenialError();
        }
        if (existing) {
          return { appointmentId: appointment.id };
        }
        const reason = outcome === "unserved" ? assertUnservedReason(input.reason) : undefined;
        if (outcome !== "unserved" && input.reason !== undefined && input.reason.trim().length > 0) {
          throw new ValidationError("reason is only recorded for unserved");
        }
        if (appointment.status !== "confirmed" || !revision) {
          throw new ValidationError("appointment is not confirmed");
        }
        if (ports.clock.now() < revision.scheduledStart) {
          throw new ValidationError("appointment has not started");
        }
        await ports.store.updateAppointmentStatus(appointment.id, appointment.businessId, outcome, reason);
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "outcome",
          appointmentId: appointment.id,
        });
        return { appointmentId: appointment.id };
      });
    },
    async retrieveGuestAppointment(input) {
      const grant = await activeGuestGrant(input.secret);
      if (!grant) {
        throw new DenialError();
      }
      const snapshot = await ports.store.getAppointmentSnapshot(grant.appointmentId);
      if (!snapshot || snapshot.appointment.businessId !== grant.businessId) {
        throw new DenialError();
      }
      return describeAppointment(snapshot, "guest");
    },
    async readAppointment(input) {
      const appointment = await requireAppointment(input.businessId, input.appointmentId, false);
      const snapshot = await ports.store.getAppointmentSnapshot(appointment.id);
      if (!snapshot) {
        throw new DenialError();
      }
      const viewer = await authorizeAppointmentActor({
        actorIdentityId: input.actorIdentityId,
        appointment,
        workerId: snapshot.workerId,
      });
      if (viewer === "guest") {
        throw new DenialError();
      }
      return describeAppointment(snapshot, viewer);
    },
    async revokeGuestAccess(input) {
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "recover");
        const appointment = await ports.store.lockAppointment(input.appointmentId);
        if (!appointment || appointment.businessId !== input.businessId) {
          throw new ValidationError("appointment unavailable");
        }
        await ports.store.revokeActiveAppointmentAccess(appointment.id, ports.clock.now());
      });
    },
    async recoverGuestAccess(input) {
      return ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "recover");
        const appointment = await ports.store.lockAppointment(input.appointmentId);
        if (!appointment || appointment.businessId !== input.businessId) {
          throw new ValidationError("appointment unavailable");
        }
        const proof = await ports.entitlement.verify({ proofAccepted: input.proofAccepted });
        if (!proof.verified) {
          throw new ValidationError("entitlement was not verified");
        }
        const secret = await issueGuestGrant(input.businessId, appointment.id);
        return { secret };
      });
    },
    async searchCustomers(input) {
      requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "directory");
      const query = assertText(input.query, "query");
      const rows = await ports.store.searchCustomers(input.businessId, query);
      return rows.map((row) => ({
        id: row.id,
        name: row.name,
        contact: row.contact,
        linked: row.userIdentityId !== undefined,
      }));
    },
    async correctCustomer(input) {
      const name = assertText(input.name, "name");
      const contact = assertText(input.contact, "contact");
      await ports.unitOfWork.execute(async () => {
        requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "directory");
        const customer = await ports.store.getCustomer(input.customerId);
        if (!customer || customer.businessId !== input.businessId) {
          throw new ValidationError("customer unavailable");
        }
        await ports.store.updateCustomer({ ...customer, name, contact });
      });
    },
    async listCustomerAppointments(input) {
      requireStaff(await ports.store.findStaffAccess(input.businessId, input.actorIdentityId), "directory");
      const customer = await ports.store.getCustomer(input.customerId);
      if (!customer || customer.businessId !== input.businessId) {
        throw new ValidationError("customer unavailable");
      }
      const snapshots = await ports.store.listAppointmentSnapshots({
        businessId: input.businessId,
        customerId: customer.id,
      });
      const details = await Promise.all(snapshots.map((row) => describeAppointment(row, "staff")));
      return details.sort(byStart);
    },
    async listMyAppointments(input) {
      if (!(await ports.identity.exists(input.actorIdentityId))) {
        throw new DenialError();
      }
      const business = await ports.store.getBusiness(input.businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      const linked = await ports.store.listLinkedCustomers(input.businessId, input.actorIdentityId);
      const details: AppointmentDetails[] = [];
      for (const customer of linked) {
        const snapshots = await ports.store.listAppointmentSnapshots({
          businessId: input.businessId,
          customerId: customer.id,
        });
        for (const snapshot of snapshots) {
          details.push(await describeAppointment(snapshot, "customer"));
        }
      }
      return details.sort(byStart);
    },
    async linkGuestCustomer(input) {
      await ports.unitOfWork.execute(async () => {
        const access = await ports.store.findStaffAccess(input.businessId, input.actorIdentityId);
        const staffFacilitating = input.subjectIdentityId !== undefined && input.subjectIdentityId !== input.actorIdentityId;
        const subjectId = staffFacilitating ? input.subjectIdentityId : input.actorIdentityId;
        if (!subjectId) {
          throw new DenialError();
        }
        if (staffFacilitating) {
          requireStaff(access, "directory");
        } else if (!(await ports.identity.exists(input.actorIdentityId))) {
          throw new DenialError();
        }
        if (!(await ports.identity.exists(subjectId))) {
          throw staffFacilitating ? new ValidationError("identity unavailable") : new DenialError();
        }
        const customer = await ports.store.getCustomer(input.customerId);
        if (!customer || customer.businessId !== input.businessId) {
          throw staffFacilitating ? new ValidationError("customer unavailable") : new DenialError();
        }
        if (customer.userIdentityId === subjectId) {
          return;
        }
        const proof = await ports.entitlement.verify({ proofAccepted: input.proofAccepted });
        if (!proof.verified) {
          throw staffFacilitating ? new ValidationError("entitlement was not verified") : new DenialError();
        }
        if (customer.userIdentityId) {
          throw new ValidationError("customer is already linked");
        }
        await ports.store.updateCustomer({ ...customer, userIdentityId: subjectId });
      });
    },
  };
}
