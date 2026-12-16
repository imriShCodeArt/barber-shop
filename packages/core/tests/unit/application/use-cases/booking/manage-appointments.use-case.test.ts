import { describe, expect, it, vi } from 'vitest';

import type { IBaselineRepository } from '../../../../../src/application/repositories/baseline.repository.interface.js';
import type { ITransactionManagerService } from '../../../../../src/application/services/transaction-manager.service.interface.js';
import { manageAppointmentsUseCase } from '../../../../../src/application/use-cases/booking/manage-appointments.use-case.js';
import {
  AccessDeniedError,
  BaselineConflictError,
  GuestBookingTokenExpiredError,
} from '../../../../../src/entities/errors/baseline.js';
import {
  NotBookableError,
  SlotUnavailableError,
} from '../../../../../src/entities/errors/booking.js';
import { InputParseError } from '../../../../../src/entities/errors/common.js';
import type {
  ManagedAppointment,
  StaffAccess,
} from '../../../../../src/entities/models/baseline.js';
import type { ITransaction } from '../../../../../src/entities/models/transaction.interface.js';
import { intervalsOverlap } from '../../../../../src/entities/rules/availability.js';
import { ALEX_ID, bookingAt, createShop } from '../../../support.js';

const guest = { kind: 'guest', token: 'ab'.repeat(32) } as const;
const guestHash =
  '271a413bd339c5709fdceaec41f14f11e9fbfb5042d72d331c65f32b284cd09a';
const otherGuest = { kind: 'guest', token: 'cd'.repeat(32) } as const;
const customer = { kind: 'customer', accountId: 'customer-1' } as const;
const otherCustomer = { kind: 'customer', accountId: 'customer-2' } as const;
const staff = { kind: 'staff', accountId: 'staff-1' } as const;
const BLAIR_ID = '236c5d31-8b94-4abe-8780-5a67dd082075';
const at = (value: string) => new Date(value);
const guestBooking = (start = '2027-03-01T10:00Z') => ({
  ...bookingAt(start),
  mode: 'guest' as const,
  guestToken: guest.token,
});
const customerBooking = (start = '2027-03-01T10:00Z') => ({
  ...bookingAt(start),
  mode: 'customer' as const,
  accountId: customer.accountId,
});

function setup() {
  const shop = createShop();
  const {
    appointmentsRepository: appointments,
    customersRepository: customers,
    staffMembersRepository,
    servicesRepository,
  } = shop;
  const [alex] = staffMembersRepository.staffMembers;
  const [assignment] = staffMembersRepository.assignments;
  if (!alex || !assignment) {
    throw new Error('Expected seeded staff and a service assignment');
  }
  staffMembersRepository.staffMembers.push({
    ...alex,
    id: BLAIR_ID,
    name: 'Blair',
  });
  staffMembersRepository.assignments.push({
    ...assignment,
    staffMemberId: BLAIR_ID,
  });
  staffMembersRepository.workingHours.push(
    ...staffMembersRepository.workingHours.map((hours) => ({
      ...hours,
      staffMemberId: BLAIR_ID,
    })),
  );
  const hashes = new Map<string, string>();
  const drafts = new Map([[guestHash, at('2027-03-02T00:00Z')]]);
  const links = new Map<string, string>();
  const staffAccess = new Map<string, StaffAccess>([
    [
      staff.accountId,
      { accountId: staff.accountId, staffMemberId: ALEX_ID, role: 'staff' },
    ],
  ]);
  const tx: ITransaction = {};

  function readManaged(id: string): ManagedAppointment | undefined {
    const appointment = appointments.appointments.find((row) => row.id === id);
    if (!appointment) {
      return;
    }
    const person = customers.customers.find(
      (row) => row.id === appointment.customerId,
    );
    const member = staffMembersRepository.staffMembers.find(
      (row) => row.id === appointment.staffMemberId,
    );
    const service = servicesRepository.services.find(
      (row) => row.id === appointment.serviceId,
    );
    if (!person || !member || !service) {
      throw new Error('Broken appointment fixture');
    }
    return {
      ...appointment,
      customer: person,
      staffName: member.name,
      serviceName: service.name,
    };
  }

  const repo = {
    getStaffAccess: vi.fn<IBaselineRepository['getStaffAccess']>(async (id) =>
      staffAccess.get(id),
    ),
    listStaffAccess: vi.fn(),
    saveStaffAccess: vi.fn(),
    deleteStaffAccess: vi.fn(),
    lockCustomerAccount: vi.fn<IBaselineRepository['lockCustomerAccount']>(
      async () => {},
    ),
    getCustomerForAccount: vi.fn<IBaselineRepository['getCustomerForAccount']>(
      async (id) => customers.customers.find((row) => row.id === links.get(id)),
    ),
    linkCustomerAccount: vi.fn<IBaselineRepository['linkCustomerAccount']>(
      async (account, id) => {
        expect(links.has(account)).toBe(false);
        links.set(account, id);
      },
    ),
    getAccountIdForCustomer: vi.fn<
      IBaselineRepository['getAccountIdForCustomer']
    >(async (customerId) => {
      for (const [accountId, id] of links) {
        if (id === customerId) return accountId;
      }
      return undefined;
    }),
    moveAppointmentToCustomer: vi.fn<
      IBaselineRepository['moveAppointmentToCustomer']
    >(async (id, customerId) => {
      const index = appointments.appointments.findIndex((row) => row.id === id);
      const current = appointments.appointments[index];
      if (!current) throw new Error('Missing appointment');
      appointments.appointments[index] = { ...current, customerId };
      return readManaged(id)!;
    }),
    getManagedAppointment: vi.fn<IBaselineRepository['getManagedAppointment']>(
      async (id) => readManaged(id),
    ),
    listCustomerAppointments: vi.fn<
      IBaselineRepository['listCustomerAppointments']
    >(async (id) =>
      appointments.appointments
        .filter((row) => row.customerId === id)
        .map((row) => readManaged(row.id)!),
    ),
    listSchedule: vi.fn<IBaselineRepository['listSchedule']>(
      async (range, staffId) =>
        appointments.appointments
          .filter(
            (row) =>
              (!staffId || row.staffMemberId === staffId) &&
              intervalsOverlap(range, row),
          )
          .map((row) => readManaged(row.id)!),
    ),
    updateAppointment: vi.fn<IBaselineRepository['updateAppointment']>(
      async (id, changes, tx) => {
        const current = readManaged(id)!;
        const updated = { ...current, ...changes };
        if (
          updated.status !== 'cancelled' &&
          (
            await appointments.listBusyIntervals(
              updated.staffMemberId,
              updated,
              tx,
              id,
            )
          ).length
        ) {
          throw new SlotUnavailableError('taken');
        }
        const index = appointments.appointments.findIndex(
          (row) => row.id === id,
        );
        appointments.appointments[index] = {
          ...appointments.appointments[index]!,
          ...changes,
        };
        return readManaged(id)!;
      },
    ),
    getGuestTokenHash: vi.fn<IBaselineRepository['getGuestTokenHash']>(
      async (id) => hashes.get(id),
    ),
    issueGuestTokenHash: vi.fn<IBaselineRepository['issueGuestTokenHash']>(
      async ({ hash, expiresAt }) => {
        drafts.set(hash, expiresAt);
      },
    ),
    consumeGuestTokenHash: vi.fn<IBaselineRepository['consumeGuestTokenHash']>(
      async (hash, now) => {
        const expiry = drafts.get(hash);
        return !!expiry && expiry > now && drafts.delete(hash);
      },
    ),
    saveGuestTokenHash: vi.fn<IBaselineRepository['saveGuestTokenHash']>(
      async (id, hash) => {
        if ([...hashes.values()].includes(hash)) {
          throw new AccessDeniedError();
        }
        hashes.set(id, hash);
      },
    ),
    hasAppointments: vi.fn(),
    listConfirmedAppointments: vi.fn(),
    listServices: vi.fn(),
    listStaffMembers: vi.fn(),
    listAssignedServices: vi.fn(),
    saveBusiness: vi.fn(),
    saveService: vi.fn(),
    saveStaffMember: vi.fn(),
    replaceWorkingHours: vi.fn(),
    listScheduleBlocks: vi.fn(),
    addScheduleBlock: vi.fn(),
    deleteScheduleBlock: vi.fn(),
  } satisfies IBaselineRepository;

  // Keep the fake atomic so a failed insert or hash write does not leave a
  // customer behind. Lock calls are asserted separately, not simulated here.
  const transactionManager: ITransactionManagerService = {
    async startTransaction<T>(callback: (tx: ITransaction) => Promise<T>) {
      const beforeAppointments = [...appointments.appointments];
      const beforeCustomers = [...customers.customers];
      const beforeDrafts = new Map(drafts);
      try {
        return await callback(tx);
      } catch (error) {
        appointments.appointments = beforeAppointments;
        customers.customers = beforeCustomers;
        drafts.clear();
        for (const [hash, expiry] of beforeDrafts) drafts.set(hash, expiry);
        throw error;
      }
    },
  };
  const managed = manageAppointmentsUseCase(
    repo,
    shop.businessRepository,
    servicesRepository,
    staffMembersRepository,
    appointments,
    customers,
    transactionManager,
    shop.clockService,
  );
  return { ...shop, repo, managed, hashes, links, staffAccess, tx };
}

describe('managed booking access and retries', () => {
  it('stores only a SHA-256 capability hash and denies invalid or unrelated access', async () => {
    const { managed, hashes, repo, tx } = setup();
    const request = guestBooking();
    const appointment = await managed.book(request);
    const hash = guestHash;

    expect(hashes.get(appointment.id)).toBe(hash);
    expect(repo.saveGuestTokenHash).toHaveBeenCalledWith(
      appointment.id,
      hash,
      tx,
    );
    expect(JSON.stringify(appointment)).not.toContain(guest.token);
    expect(JSON.stringify(appointment)).not.toContain(hash);
    expect(await managed.get({ id: appointment.id, access: guest })).toEqual(
      appointment,
    );
    expect(await managed.get({ id: appointment.id, access: staff })).toEqual(
      appointment,
    );
    for (const [access, id] of [
      [guest, crypto.randomUUID()],
      [guest, 'invalid-id'],
      [otherGuest, appointment.id],
      [{ kind: 'guest', token: 'invalid' }, appointment.id],
      [customer, appointment.id],
      [{ kind: 'staff', accountId: customer.accountId }, appointment.id],
    ] as const) {
      await expect(managed.get({ id, access })).rejects.toThrow(
        AccessDeniedError,
      );
    }
    await expect(
      managed.book({ ...request, guestToken: 'invalid' }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(
      managed.book({ ...request, guestToken: otherGuest.token }),
    ).rejects.toThrow(AccessDeniedError);
  });

  it('only accepts package-issued capabilities and expires unclaimed drafts without breaking retries', async () => {
    const { managed, repo, clockService } = setup();
    const request = guestBooking();
    await expect(
      managed.book({ ...request, guestToken: '00'.repeat(32) }),
    ).rejects.toBeInstanceOf(GuestBookingTokenExpiredError);

    const issued = await managed.issueGuestToken();
    const unused = await managed.issueGuestToken();
    expect(issued).toMatch(/^[a-f0-9]{64}$/);
    expect(unused).not.toBe(issued);
    expect(JSON.stringify(repo.issueGuestTokenHash.mock.calls)).not.toContain(
      issued,
    );
    const booked = await managed.book({ ...request, guestToken: issued });
    clockService.current = new Date(
      clockService.current.getTime() + 16 * 60_000,
    );
    await expect(
      managed.book({ ...request, guestToken: issued }),
    ).resolves.toEqual(booked);
    await expect(
      managed.book({
        ...guestBooking('2027-03-01T11:00Z'),
        guestToken: unused,
      }),
    ).rejects.toBeInstanceOf(GuestBookingTokenExpiredError);
  });

  it.each(['taken', 'duplicate'] as const)(
    'checks actor ownership when a concurrent retry hits %s',
    async (failure) => {
      const { managed, appointmentsRepository, customersRepository } = setup();
      const request = guestBooking();
      const first = await managed.book(request);
      const find = vi.spyOn(
        appointmentsRepository,
        'findAppointmentByRequestKey',
      );
      const retry =
        failure === 'taken'
          ? request
          : { ...request, startsAt: at('2027-03-01T11:00Z') };

      find.mockResolvedValueOnce(undefined);
      await expect(managed.book(retry)).resolves.toEqual(first);
      find.mockResolvedValueOnce(undefined);
      await expect(
        managed.book({ ...retry, guestToken: otherGuest.token }),
      ).rejects.toThrow(AccessDeniedError);
      expect(customersRepository.customers).toHaveLength(1);
      expect(appointmentsRepository.appointments).toHaveLength(1);
    },
  );

  it('cannot attach a new appointment to a guest capability that was already issued', async () => {
    const { managed, appointmentsRepository, customersRepository } = setup();
    await managed.book(guestBooking());
    await expect(
      managed.book(guestBooking('2027-03-01T11:00Z')),
    ).rejects.toThrow(AccessDeniedError);
    expect(appointmentsRepository.appointments).toHaveLength(1);
    expect(customersRepository.customers).toHaveLength(1);
  });

  it('links one account profile without matching legacy, guest, or other accounts by contact details', async () => {
    const { managed, bookAppointment, repo, tx } = setup();
    const legacy = await bookAppointment(bookingAt('2027-03-01T09:00Z'));
    const anonymous = await managed.book(guestBooking('2027-03-01T09:30Z'));
    const request = customerBooking();
    const own = await managed.book(request);
    const next = await managed.book({
      ...customerBooking('2027-03-01T10:30Z'),
      customer: { name: 'Different Example', email: 'different@example.com' },
    });

    expect(next.customer).toEqual(own.customer);
    expect(own.customerId).not.toBe(legacy.customerId);
    expect(own.customerId).not.toBe(anonymous.customerId);
    expect(repo.lockCustomerAccount).toHaveBeenCalledWith(
      customer.accountId,
      tx,
    );
    expect(repo.linkCustomerAccount).toHaveBeenCalledExactlyOnceWith(
      customer.accountId,
      own.customerId,
      tx,
    );
    await expect(managed.book(request)).resolves.toEqual(own);
    await expect(
      managed.book({ ...request, accountId: otherCustomer.accountId }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(managed.book({ ...request, mode: 'staff' })).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(managed.get({ access: guest, id: legacy.id })).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(managed.listMine(otherCustomer.accountId)).resolves.toEqual(
      [],
    );

    const other = await managed.book({
      ...customerBooking('2027-03-01T11:00Z'),
      accountId: otherCustomer.accountId,
    });
    expect(other.customerId).not.toBe(own.customerId);
    await expect(
      managed.get({ id: other.id, access: customer }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(managed.listMine(customer.accountId)).resolves.toEqual([
      own,
      next,
    ]);
  });

  it('keeps staff retries authorized and does not create links for staff bookings', async () => {
    const { managed, links, hashes, staffAccess } = setup();
    const request = {
      ...bookingAt('2027-04-05T09:07Z'),
      mode: 'staff' as const,
      accountId: staff.accountId,
      startsAt: '2027-04-05T10:07',
    };
    const manual = await managed.book(request);

    expect(manual.startsAt).toEqual(at('2027-04-05T09:07Z'));
    await expect(managed.book(request)).resolves.toEqual(manual);
    expect(links.size).toBe(0);
    expect(hashes.size).toBe(0);
    staffAccess.delete(staff.accountId);
    await expect(managed.book(request)).rejects.toThrow(AccessDeniedError);
    await expect(managed.get({ access: staff, id: manual.id })).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(
      managed.listSchedule({
        accountId: staff.accountId,
        localDate: '2027-04-05',
      }),
    ).rejects.toThrow(AccessDeniedError);
  });

  it('validates input without treating local strings or fractional seconds as exact customer starts', async () => {
    const { managed } = setup();
    await expect(
      managed.book({ ...customerBooking(), startsAt: '2027-03-01T10:00' }),
    ).rejects.toThrow(InputParseError);
    await expect(
      managed.book({ ...customerBooking(), startsAt: '2027-02-30T10:00Z' }),
    ).rejects.toThrow(InputParseError);
    await expect(
      managed.book({
        ...customerBooking(),
        startsAt: '2027-03-01T10:00:00.0001Z',
      }),
    ).rejects.toMatchObject({ reason: 'off_grid' });
    await expect(
      managed.book({
        ...customerBooking(),
        startsAt: '2027-03-01T11:00+01:00',
      }),
    ).resolves.toMatchObject({ startsAt: at('2027-03-01T10:00Z') });
    await expect(
      managed.listSchedule({
        accountId: staff.accountId,
        localDate: '2027-02-30',
      }),
    ).rejects.toThrow(InputParseError);
  });
});

describe('rescheduling and attendance', () => {
  it('uses the snapshot on a move and ignores only the appointment’s own interval', async () => {
    const { managed, servicesRepository, repo, tx } = setup();
    const own = await managed.book(customerBooking());
    await managed.book(guestBooking('2027-03-01T11:00Z'));
    Object.assign(servicesRepository.services[0]!, {
      priceMinor: 3800,
      durationMinutes: 75,
    });
    const selection = { id: own.id, access: customer, staffMemberId: ALEX_ID };

    const slots = await managed.listRescheduleTimes({
      ...selection,
      localDate: '2027-03-01',
    });
    expect(slots).toContainEqual(at('2027-03-01T10:15Z'));
    expect(slots).toContainEqual(at('2027-03-01T11:30Z'));
    expect(slots).not.toContainEqual(at('2027-03-01T10:45Z'));
    await expect(
      managed.reschedule({ ...selection, startsAt: at('2027-03-01T10:45Z') }),
    ).rejects.toMatchObject({ reason: 'taken' });
    await expect(
      managed.reschedule({ ...selection, startsAt: at('2027-03-01T10:15Z') }),
    ).resolves.toMatchObject({
      id: own.id,
      serviceId: own.serviceId,
      priceMinor: own.priceMinor,
      durationMinutes: own.durationMinutes,
      endsAt: at('2027-03-01T10:45Z'),
      status: 'confirmed',
    });
    expect(repo.getManagedAppointment).toHaveBeenCalledWith(own.id, tx, true);
    expect(repo.updateAppointment).toHaveBeenCalledExactlyOnceWith(
      own.id,
      {
        staffMemberId: ALEX_ID,
        startsAt: at('2027-03-01T10:15Z'),
        endsAt: at('2027-03-01T10:45Z'),
      },
      tx,
    );

    await expect(
      managed.reschedule({
        ...selection,
        staffMemberId: BLAIR_ID,
        startsAt: '2027-03-01T11:30Z',
      }),
    ).resolves.toMatchObject({
      staffMemberId: BLAIR_ID,
      staffName: 'Blair',
      durationMinutes: own.durationMinutes,
    });
    servicesRepository.services[0]!.offered = false;
    await expect(
      managed.reschedule({ ...selection, startsAt: at('2027-03-01T10:15Z') }),
    ).rejects.toThrow(NotBookableError);
    await expect(managed.get({ ...selection })).resolves.toMatchObject({
      status: 'confirmed',
      staffMemberId: BLAIR_ID,
    });
  });

  it('applies authorization and schedule blocks to all moves, including staff overrides', async () => {
    const { managed, appointmentsRepository } = setup();
    const first = await managed.book(guestBooking());
    const selection = { id: first.id, staffMemberId: ALEX_ID };
    const localDate = '2027-04-05';
    const desired = at('2027-04-05T09:07Z');

    await expect(
      managed.listRescheduleTimes({
        ...selection,
        localDate,
        access: otherGuest,
      }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(
      managed.reschedule({ ...selection, startsAt: desired, access: customer }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(
      managed.reschedule({ ...selection, startsAt: desired, access: guest }),
    ).rejects.toMatchObject({ reason: 'off_grid' });
    await expect(
      managed.reschedule({
        ...selection,
        startsAt: '2027-04-05T10:00+01:00',
        access: guest,
      }),
    ).rejects.toMatchObject({ reason: 'outside_window' });
    await expect(
      managed.listRescheduleTimes({ ...selection, localDate, access: guest }),
    ).resolves.toEqual([]);
    await expect(
      managed.listRescheduleTimes({ ...selection, localDate, access: staff }),
    ).resolves.toContainEqual(desired);
    await expect(
      managed.reschedule({
        ...selection,
        startsAt: '2027-04-05T10:07:01',
        access: staff,
      }),
    ).rejects.toMatchObject({ reason: 'off_grid' });
    await expect(
      managed.reschedule({
        ...selection,
        startsAt: at('2027-03-01T12:05Z'),
        access: staff,
      }),
    ).rejects.toMatchObject({ reason: 'outside_hours' });

    appointmentsRepository.scheduleBlocks.push({
      id: first.id,
      staffMemberId: null,
      startsAt: at('2027-04-05T09:15Z'),
      endsAt: at('2027-04-05T09:45Z'),
    });
    await expect(
      managed.reschedule({ ...selection, startsAt: desired, access: staff }),
    ).rejects.toMatchObject({ reason: 'taken' });
    await expect(
      managed.listRescheduleTimes({ ...selection, localDate, access: staff }),
    ).resolves.not.toContainEqual(desired);
    await expect(
      managed.reschedule({
        ...selection,
        startsAt: '2027-04-05T10:45',
        access: staff,
      }),
    ).resolves.toMatchObject({
      startsAt: at('2027-04-05T09:45Z'),
    });
  });

  it('blocks lifecycle changes outside their role and time, and frees cancelled slots', async () => {
    const { managed, clockService, repo, tx } = setup();
    const cancellable = await managed.book(guestBooking());
    const attending = await managed.book(customerBooking('2027-03-01T10:30Z'));
    const missed = await managed.book(customerBooking('2027-03-01T11:00Z'));
    const attendingTarget = { id: attending.id, access: staff };
    const guestTarget = { id: cancellable.id, access: guest };

    await expect(
      managed.updateStatus({ ...guestTarget, status: 'no_show' }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(
      managed.updateStatus({ ...attendingTarget, status: 'completed' }),
    ).rejects.toThrow(BaselineConflictError);
    await expect(
      managed.updateStatus({
        ...guestTarget,
        access: otherGuest,
        status: 'cancelled',
      }),
    ).rejects.toThrow(AccessDeniedError);
    await expect(
      managed.updateStatus({ ...guestTarget, status: 'cancelled' }),
    ).resolves.toMatchObject({ status: 'cancelled' });
    expect(repo.getManagedAppointment).toHaveBeenCalledWith(
      cancellable.id,
      tx,
      true,
    );
    await expect(
      managed.reschedule({
        ...guestTarget,
        staffMemberId: ALEX_ID,
        startsAt: '2027-03-01T13:00Z',
      }),
    ).rejects.toThrow(BaselineConflictError);
    const replacement = await managed.book(customerBooking());
    expect(replacement.startsAt).toEqual(cancellable.startsAt);
    await expect(
      managed.updateStatus({
        id: replacement.id,
        access: customer,
        status: 'cancelled',
      }),
    ).resolves.toMatchObject({ status: 'cancelled' });

    clockService.current = attending.startsAt;
    await expect(
      managed.updateStatus({ ...attendingTarget, status: 'cancelled' }),
    ).rejects.toThrow(BaselineConflictError);
    await expect(
      managed.listRescheduleTimes({
        ...attendingTarget,
        staffMemberId: ALEX_ID,
        localDate: '2027-03-01',
      }),
    ).rejects.toThrow(BaselineConflictError);
    await expect(
      managed.reschedule({
        ...attendingTarget,
        staffMemberId: ALEX_ID,
        startsAt: '2027-03-01T13:00Z',
      }),
    ).rejects.toThrow(BaselineConflictError);
    await expect(managed.listMine(customer.accountId)).resolves.toEqual([
      missed,
    ]);
    await expect(
      managed.updateStatus({ ...attendingTarget, status: 'completed' }),
    ).resolves.toMatchObject({ status: 'completed' });
    await expect(
      managed.updateStatus({ ...attendingTarget, status: 'no_show' }),
    ).rejects.toThrow(BaselineConflictError);
    clockService.current = missed.startsAt;
    await expect(
      managed.updateStatus({ id: missed.id, access: staff, status: 'no_show' }),
    ).resolves.toMatchObject({ status: 'no_show' });
    await expect(managed.listMine(customer.accountId)).resolves.toEqual([]);
  });

  it('uses the business local day for the schedule and rejects skipped or repeated local starts', async () => {
    const { managed, repo, tx, staffMembersRepository } = setup();
    staffMembersRepository.workingHours.push({
      staffMemberId: ALEX_ID,
      weekday: 7,
      startMinute: 0,
      endMinute: 5 * 60,
    });
    const manual = {
      ...bookingAt('2027-03-28T03:00Z'),
      mode: 'staff' as const,
      accountId: staff.accountId,
    };
    await expect(
      managed.book({ ...manual, startsAt: '2027-03-28T01:30' }),
    ).rejects.toThrow(InputParseError);
    await expect(
      managed.book({ ...manual, startsAt: '2027-10-31T01:30' }),
    ).rejects.toThrow(InputParseError);
    await expect(
      managed.book({ ...manual, startsAt: '2027-10-31T01:30+01:00' }),
    ).rejects.toMatchObject({ reason: 'repeated_local_time' });
    const valid = await managed.book(manual);
    await expect(
      managed.listSchedule({
        accountId: staff.accountId,
        localDate: '2027-03-28',
        staffMemberId: ALEX_ID,
      }),
    ).resolves.toEqual({ timeZone: 'Europe/London', appointments: [valid] });
    expect(repo.listSchedule).toHaveBeenCalledWith(
      {
        startsAt: at('2027-03-28T00:00Z'),
        endsAt: at('2027-03-28T23:00Z'),
      },
      ALEX_ID,
      tx,
    );
  });
});

describe('claiming a guest appointment', () => {
  const terms = (appointment: ManagedAppointment) => ({
    priceMinor: appointment.priceMinor,
    durationMinutes: appointment.durationMinutes,
    status: appointment.status,
    startsAt: appointment.startsAt,
    endsAt: appointment.endsAt,
    serviceId: appointment.serviceId,
    staffMemberId: appointment.staffMemberId,
  });

  it.each([
    ['email', { name: 'Email Example', email: 'email@example.com' }],
    ['phone', { name: 'Phone Example', phone: '5550100' }],
    [
      'email and phone',
      {
        name: 'Both Example',
        email: 'both@example.com',
        phone: '5550101',
      },
    ],
  ] as const)(
    'saves a %s guest visit onto a new account and leaves its terms unchanged',
    async (_label, contact) => {
      const { managed, customersRepository, hashes, repo } = setup();
      const booked = await managed.book({
        ...guestBooking(),
        customer: contact,
      });

      const claimed = await managed.claimGuestAppointment({
        accountId: customer.accountId,
        id: booked.id,
        guestToken: guest.token,
      });

      expect(claimed).toMatchObject({
        id: booked.id,
        customerId: booked.customerId,
        customer: booked.customer,
        ...terms(booked),
      });
      expect(hashes.get(booked.id)).toBe(guestHash);
      expect(repo.updateAppointment).not.toHaveBeenCalled();
      expect(await managed.listMine(customer.accountId)).toEqual([claimed]);
      expect(await managed.get({ id: booked.id, access: guest })).toEqual(
        claimed,
      );
      expect(
        await managed.claimGuestAppointment({
          accountId: customer.accountId,
          id: booked.id,
          guestToken: guest.token,
        }),
      ).toEqual(claimed);
      expect(customersRepository.customers).toEqual([booked.customer]);
    },
  );

  it('denies a bad token, an unknown visit, and a second account', async () => {
    const { managed } = setup();
    const booked = await managed.book(guestBooking());
    const claim = {
      accountId: customer.accountId,
      id: booked.id,
      guestToken: guest.token,
    };

    await expect(
      managed.claimGuestAppointment({
        ...claim,
        guestToken: otherGuest.token,
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(
      managed.claimGuestAppointment({
        ...claim,
        guestToken: 'not-a-token',
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(
      managed.claimGuestAppointment({
        ...claim,
        id: crypto.randomUUID(),
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(await managed.listMine(customer.accountId)).toEqual([]);

    await managed.claimGuestAppointment(claim);
    await expect(
      managed.claimGuestAppointment({
        ...claim,
        accountId: otherCustomer.accountId,
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(await managed.listMine(otherCustomer.accountId)).toEqual([]);
    expect(await managed.listMine(customer.accountId)).toEqual([
      expect.objectContaining({ id: booked.id, ...terms(booked) }),
    ]);
    expect(await managed.get({ id: booked.id, access: guest })).toMatchObject({
      id: booked.id,
      status: 'confirmed',
    });
  });

  it('does not attach a guest visit because an account used the same email', async () => {
    const { managed } = setup();
    const guestVisit = await managed.book({
      ...guestBooking('2027-03-01T10:00Z'),
      customer: { name: 'Guest Example', email: 'same@example.com' },
    });
    const accountVisit = await managed.book({
      ...bookingAt('2027-03-01T11:00Z'),
      mode: 'customer',
      accountId: otherCustomer.accountId,
      customer: { name: 'Account Example', email: 'same@example.com' },
    });

    expect(await managed.listMine(otherCustomer.accountId)).toEqual([
      accountVisit,
    ]);
    await expect(
      managed.claimGuestAppointment({
        accountId: otherCustomer.accountId,
        id: guestVisit.id,
        guestToken: otherGuest.token,
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(
      (await managed.listMine(otherCustomer.accountId)).map(({ id }) => id),
    ).toEqual([accountVisit.id]);
    expect(guestVisit.customerId).not.toBe(accountVisit.customerId);
  });

  it('moves only the visit when the account already has a customer', async () => {
    const { managed, customersRepository, repo } = setup();
    const own = await managed.book({
      ...customerBooking('2027-03-01T10:00Z'),
      customer: {
        name: 'Sam Example',
        email: 'sam@example.com',
        phone: '5550199',
      },
    });
    const guestVisit = await managed.book({
      ...guestBooking('2027-03-01T11:00Z'),
      customer: { name: 'Riley Example', phone: '5550100' },
    });

    const claimed = await managed.claimGuestAppointment({
      accountId: customer.accountId,
      id: guestVisit.id,
      guestToken: guest.token,
    });

    expect(claimed.customerId).toBe(own.customerId);
    expect(claimed.customer).toEqual(own.customer);
    expect(claimed).toMatchObject({ id: guestVisit.id, ...terms(guestVisit) });
    expect(customersRepository.customers).toEqual([own.customer]);
    expect(own.customer).toMatchObject({
      name: 'Sam Example',
      email: 'sam@example.com',
      phone: '5550199',
    });
    expect(repo.updateAppointment).not.toHaveBeenCalled();
    expect(
      (await managed.listMine(customer.accountId)).map(({ id }) => id),
    ).toEqual([own.id, guestVisit.id]);
    expect(await managed.get({ id: guestVisit.id, access: guest })).toEqual(
      claimed,
    );
  });

  it('keeps a guest customer who still has another appointment', async () => {
    const { managed, customersRepository, appointmentsRepository } = setup();
    const own = await managed.book(customerBooking('2027-03-01T10:00Z'));
    const guestVisit = await managed.book(guestBooking('2027-03-01T11:00Z'));
    const current = appointmentsRepository.appointments.find(
      (row) => row.id === guestVisit.id,
    );
    if (!current) throw new Error('Missing guest appointment');
    const extraId = crypto.randomUUID();
    appointmentsRepository.appointments.push({
      ...current,
      id: extraId,
      startsAt: at('2027-03-01T15:00Z'),
      endsAt: at('2027-03-01T15:30Z'),
      requestKey: crypto.randomUUID(),
    });

    await managed.claimGuestAppointment({
      accountId: customer.accountId,
      id: guestVisit.id,
      guestToken: guest.token,
    });

    expect(
      customersRepository.customers.some(
        (row) => row.id === guestVisit.customerId,
      ),
    ).toBe(true);
    expect(
      appointmentsRepository.appointments.find((row) => row.id === extraId)
        ?.customerId,
    ).toBe(guestVisit.customerId);
    expect(
      appointmentsRepository.appointments.find(
        (row) => row.id === guestVisit.id,
      )?.customerId,
    ).toBe(own.customerId);
  });

  it('keeps a cancelled status when the visit is saved', async () => {
    const { managed } = setup();
    const booked = await managed.book(guestBooking());
    await managed.updateStatus({
      id: booked.id,
      access: guest,
      status: 'cancelled',
    });

    const claimed = await managed.claimGuestAppointment({
      accountId: customer.accountId,
      id: booked.id,
      guestToken: guest.token,
    });

    expect(claimed.status).toBe('cancelled');
    expect(claimed).toMatchObject(terms({ ...booked, status: 'cancelled' }));
    expect(await managed.listMine(customer.accountId)).toEqual([]);
  });
});
