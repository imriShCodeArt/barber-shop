import { randomUUID } from "node:crypto";
import { DenialError, ValidationError } from "../errors.js";
import { listCandidateStarts } from "../modules/availability/candidates.js";
import { effectiveTerms } from "./catalog/effective-terms.js";
import { weekdayOfLocalDate } from "./checks.js";
import type { BoundaryShared } from "./shared.js";
import type { ApplicationBoundary, Quote } from "./types.js";

export function bookingUseCases(shared: BoundaryShared): Pick<
  ApplicationBoundary,
  "listAvailability" | "quote" | "book" | "amend" | "cancel"
> {
  const {
    ports, hoursAndClosures, quote, bookingActor, issueGuestGrant,
    authorizeAppointmentActor, requireAppointment, resolveCustomer, writeRevision,
  } = shared;

  async function insertBooking(
    quoted: Quote,
    customerId: string,
    channel: NonNullable<Parameters<ApplicationBoundary["book"]>[0]["channel"]>,
  ): Promise<string> {
    const appointmentId = randomUUID();
    const revisionId = randomUUID();
    await ports.store.insertAppointment({
      id: appointmentId,
      businessId: quoted.businessId,
      customerId,
      channel,
      status: "confirmed",
      createdAt: ports.clock.now(),
    });
    await writeRevision({
      businessId: quoted.businessId,
      appointmentId,
      revisionId,
      revisionNumber: 1,
      workerId: quoted.workerId,
      quoted,
    });
    return appointmentId;
  }

  type AmendmentSelection = Parameters<ApplicationBoundary["amend"]>[0];

  async function loadAmendment(input: AmendmentSelection, lock: boolean) {
    const appointment = await requireAppointment(input.businessId, input.appointmentId, lock);
    const current = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
    await authorizeAppointmentActor({
      actorIdentityId: input.actorIdentityId,
      guestSecret: input.guestSecret,
      appointment,
      workerId: current?.workerId,
    });
    await authorizeAppointmentActor({
      actorIdentityId: input.actorIdentityId,
      guestSecret: input.guestSecret,
      appointment,
      workerId: input.workerId,
    });
    if (appointment.status !== "confirmed" || !current || current.appointmentId !== appointment.id) {
      throw new ValidationError("appointment is not confirmed");
    }
    if (appointment.currentRevisionId !== input.expectedRevisionId) {
      throw new ValidationError("stale revision");
    }
    if (!(ports.clock.now() < current.scheduledStart)) {
      throw new ValidationError("appointment has started");
    }
    const previous = await ports.store.listRevisionServices(current.id);
    const sameServices =
      previous.length === input.serviceIds.length && previous.every((item, index) => item.serviceId === input.serviceIds[index]);
    if (current.workerId === input.workerId && current.scheduledStart.getTime() === input.start.getTime() && sameServices) {
      throw new ValidationError("no change");
    }
    return { appointment, current, previous };
  }

  async function priceAmendment(
    input: AmendmentSelection,
    { appointment, current, previous }: Awaited<ReturnType<typeof loadAmendment>>,
  ): Promise<Quote> {
    const preserved =
      current.workerId === input.workerId
        ? new Map(previous.map((item) => [item.serviceId, { price: item.agreedPrice, durationSeconds: item.agreedDurationSeconds }]))
        : undefined;
    return quote({
      businessId: input.businessId,
      workerId: input.workerId,
      serviceIds: input.serviceIds,
      start: input.start,
      excludeAppointmentId: appointment.id,
      preserved,
      timing: current.scheduledStart.getTime() === input.start.getTime() ? "unchanged" : "scheduled",
    });
  }

  return {
    async listAvailability(input) {
      const business = await ports.store.getBusiness(input.businessId);
      if (!business) {
        throw new ValidationError("business not found");
      }
      const terms = await effectiveTerms(ports.store, input.businessId, input.workerId, input.serviceIds);
      const weekday = weekdayOfLocalDate(business.timeZone, input.localDate);
      const schedule = await hoursAndClosures(input.businessId, input.workerId, input.localDate, weekday);
      const occupied = await ports.store.listOccupancy(input.workerId);
      const starts = listCandidateStarts({
        localDate: input.localDate,
        timeZone: business.timeZone,
        slotIntervalMinutes: business.slotIntervalMinutes,
        durationSeconds: terms.durationSeconds,
        hours: schedule.hours,
        occupied,
        workerId: input.workerId,
        now: ports.clock.now(),
        closures: schedule.closures,
      });
      return { starts };
    },
    quote(input) {
      return shared.quote(input);
    },
    async book(input) {
      const channel = input.channel ?? "online";
      if (input.immediate && channel !== "walk_in") {
        throw new ValidationError("only a walk-in can start immediately");
      }
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          if (existing.command !== "book") {
            throw new ValidationError("idempotency key already used");
          }
          const appointment = await ports.store.getAppointment(existing.appointmentId);
          if (!appointment || appointment.businessId !== input.businessId) {
            throw new DenialError();
          }
          await authorizeAppointmentActor({
            actorIdentityId: input.actorIdentityId,
            appointment,
            workerId: input.workerId,
          });
          return { appointmentId: existing.appointmentId };
        }
        const actor = await bookingActor(input.businessId, input.actorIdentityId, input.workerId);
        if (actor === "customer" && channel !== "online") {
          throw new DenialError();
        }
        if (input.immediate && actor !== "staff") {
          throw new DenialError();
        }
        const start = input.immediate ? ports.clock.now() : input.start;
        if (!start) {
          throw new ValidationError("start is required");
        }
        const quoted = await quote({
          businessId: input.businessId,
          workerId: input.workerId,
          serviceIds: input.serviceIds,
          start,
          timing: input.immediate ? "immediate" : "scheduled",
        });
        const customerId = await resolveCustomer({
          actor,
          actorIdentityId: input.actorIdentityId,
          businessId: input.businessId,
          customerId: input.customerId,
          customerName: input.customerName,
          customerContact: input.customerContact,
        });
        const appointmentId = await insertBooking(quoted, customerId, channel);
        const customer = await ports.store.getCustomer(customerId);
        const guestSecret = customer?.userIdentityId ? undefined : await issueGuestGrant(input.businessId, appointmentId);
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "book",
          appointmentId,
        });
        return guestSecret ? { appointmentId, guestSecret } : { appointmentId };
      });
    },
    async amend(input) {
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          if (existing.command !== "amend" || existing.appointmentId !== input.appointmentId) {
            throw new ValidationError("idempotency key already used");
          }
          const appointment = await ports.store.lockAppointment(input.appointmentId);
          if (!appointment || appointment.businessId !== input.businessId || !appointment.currentRevisionId) {
            throw new DenialError();
          }
          const current = await ports.store.getRevision(appointment.currentRevisionId);
          await authorizeAppointmentActor({
            actorIdentityId: input.actorIdentityId,
            guestSecret: input.guestSecret,
            appointment,
            workerId: current?.workerId,
          });
          return { appointmentId: appointment.id, revisionId: appointment.currentRevisionId };
        }
        const selection = await loadAmendment(input, true);
        const { appointment, current } = selection;
        if (!input.accepted) {
          throw new ValidationError("customer acceptance is required");
        }
        const quoted = await priceAmendment(input, selection);
        const revisionId = randomUUID();
        await writeRevision({
          businessId: input.businessId,
          appointmentId: appointment.id,
          revisionId,
          revisionNumber: current.revisionNumber + 1,
          workerId: input.workerId,
          quoted,
        });
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "amend",
          appointmentId: appointment.id,
        });
        return { appointmentId: appointment.id, revisionId };
      });
    },
    async cancel(input) {
      return ports.unitOfWork.execute(async () => {
        const existing = await ports.store.findIdempotency(input.businessId, input.idempotencyKey);
        if (existing) {
          if (existing.command !== "cancel" || existing.appointmentId !== input.appointmentId) {
            throw new ValidationError("idempotency key already used");
          }
          const appointment = await ports.store.getAppointment(existing.appointmentId);
          if (!appointment || appointment.businessId !== input.businessId) {
            throw new DenialError();
          }
          const revision = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
          await authorizeAppointmentActor({
            actorIdentityId: input.actorIdentityId,
            guestSecret: input.guestSecret,
            appointment,
            workerId: revision?.workerId,
          });
          return { appointmentId: appointment.id };
        }
        const appointment = await ports.store.lockAppointment(input.appointmentId);
        if (!appointment || appointment.businessId !== input.businessId) {
          throw new DenialError();
        }
        const revision = appointment.currentRevisionId ? await ports.store.getRevision(appointment.currentRevisionId) : undefined;
        await authorizeAppointmentActor({
          actorIdentityId: input.actorIdentityId,
          guestSecret: input.guestSecret,
          appointment,
          workerId: revision?.workerId,
        });
        if (appointment.status === "cancelled") {
          return { appointmentId: appointment.id };
        }
        if (appointment.status !== "confirmed" || !revision) {
          throw new ValidationError("appointment is not confirmed");
        }
        if (!(ports.clock.now() < revision.scheduledStart)) {
          throw new ValidationError("appointment has started");
        }
        await ports.store.deleteOccupancy(appointment.id);
        await ports.store.updateAppointmentStatus(appointment.id, appointment.businessId, "cancelled", undefined);
        await ports.store.insertIdempotency({
          businessId: input.businessId,
          key: input.idempotencyKey,
          command: "cancel",
          appointmentId: appointment.id,
        });
        return { appointmentId: appointment.id };
      });
    },
  };
}
