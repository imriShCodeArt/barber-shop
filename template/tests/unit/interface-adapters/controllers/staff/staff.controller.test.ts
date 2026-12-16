import {
  AccessDeniedError,
  InputParseError,
  ScheduleConflictError,
  type IManageAppointmentsUseCase,
  type IManageBusinessUseCase,
  type ManagedAppointment,
} from '@clearweb/rails';
import { describe, expect, it, vi } from 'vitest';

import { UnauthenticatedError } from '@/src/entities/errors/auth';
import type { Account } from '@/src/entities/models/account';
import { MockAccountsRepository } from '@/src/infrastructure/repositories/accounts.repository.mock';
import { MockAuthenticationService } from '@/src/infrastructure/services/authentication.service.mock';
import { staffController } from '@/src/interface-adapters/controllers/staff/staff.controller';

const ACTOR = '05a41401-2cb8-4b14-9207-ba0546b102ab';
const TARGET = 'cdf33d35-4d61-451e-8adb-46894d431e49';
const MEMBER = '1c51dc04-10b2-45ca-87f2-4c8ed69b80f3';
const SERVICE = '3b19efe9-2325-4105-8f31-1a9db3586934';
const APPOINTMENT = '351cd9bf-73c5-4008-b093-1a6dd7b0e02f';
const REQUEST = '63c991df-b2e1-4ad2-9219-f723eea8c6ba';
const CUSTOMER = '3056f532-9c79-41d5-a66b-a511dd67c579';
const PHONE = '020 7946 0000';
const LOCAL_START = '2027-07-01T10:00';
const START = new Date('2027-07-01T09:00:00Z');
const END = new Date('2027-07-01T09:30:00Z');
const TIME_ZONE = 'Europe/London';

const account = (id: string, email: string): Account => ({
  id,
  email,
  passwordHash: 'fake-hash',
  createdAt: new Date('2027-06-01T09:00:00Z'),
});

const appointment: ManagedAppointment = {
  id: APPOINTMENT,
  staffMemberId: MEMBER,
  staffName: 'Alex Example',
  serviceId: SERVICE,
  serviceName: 'Haircut',
  customerId: CUSTOMER,
  customer: { id: CUSTOMER, name: 'Sam Example', phone: PHONE, email: null },
  startsAt: START,
  endsAt: END,
  priceMinor: 2000,
  currency: 'GBP',
  durationMinutes: 30,
  status: 'confirmed',
  requestKey: REQUEST,
  createdAt: START,
};

const booking = {
  serviceId: SERVICE,
  staffMemberId: MEMBER,
  startsAt: LOCAL_START,
  requestKey: REQUEST,
  customer: { name: ' Sam Example ', email: '', phone: PHONE },
};

async function setup(role: 'owner' | 'staff' = 'owner') {
  const authentication = new MockAuthenticationService();
  const accounts = new MockAccountsRepository();
  const { cookie } = await authentication.createSession(
    account(ACTOR, 'staff@example.com'),
  );
  const config = {
    role,
    business: undefined,
    services: [],
    staff: [],
    blocks: [
      { id: REQUEST, staffMemberId: null, startsAt: START, endsAt: END },
    ],
    access: [{ accountId: ACTOR, staffMemberId: MEMBER, role }],
  };
  const business = {
    get: vi.fn<IManageBusinessUseCase['get']>().mockResolvedValue(config),
    saveBusiness: vi.fn<IManageBusinessUseCase['saveBusiness']>(),
    saveService: vi.fn<IManageBusinessUseCase['saveService']>(),
    saveStaff: vi.fn<IManageBusinessUseCase['saveStaff']>(),
    replaceHours: vi.fn<IManageBusinessUseCase['replaceHours']>(),
    addBlock: vi.fn<IManageBusinessUseCase['addBlock']>(),
    removeBlock: vi.fn<IManageBusinessUseCase['removeBlock']>(),
    grantAccess: vi.fn<IManageBusinessUseCase['grantAccess']>(),
    revokeAccess: vi.fn<IManageBusinessUseCase['revokeAccess']>(),
    bootstrapOwner: vi.fn<IManageBusinessUseCase['bootstrapOwner']>(),
  } satisfies IManageBusinessUseCase;
  const appointments = {
    issueGuestToken: vi.fn<IManageAppointmentsUseCase['issueGuestToken']>(),
    get: vi.fn<IManageAppointmentsUseCase['get']>(),
    book: vi
      .fn<IManageAppointmentsUseCase['book']>()
      .mockResolvedValue(appointment),
    listMine: vi.fn<IManageAppointmentsUseCase['listMine']>(),
    listSchedule: vi
      .fn<IManageAppointmentsUseCase['listSchedule']>()
      .mockResolvedValue({ timeZone: TIME_ZONE, appointments: [appointment] }),
    listRescheduleTimes:
      vi.fn<IManageAppointmentsUseCase['listRescheduleTimes']>(),
    reschedule: vi.fn<IManageAppointmentsUseCase['reschedule']>(),
    updateStatus: vi.fn<IManageAppointmentsUseCase['updateStatus']>(),
    claimGuestAppointment:
      vi.fn<IManageAppointmentsUseCase['claimGuestAppointment']>(),
  } satisfies IManageAppointmentsUseCase;
  return {
    accounts,
    appointments,
    business,
    controller: staffController(
      authentication,
      accounts,
      business,
      appointments,
    ),
    token: cookie.value,
  };
}

describe('staff controller', () => {
  it('rejects missing and invalid sessions before consulting use cases', async () => {
    const { controller, business, appointments } = await setup();
    await expect(controller.get(undefined)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(controller.book('expired', booking)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    expect(business.get).not.toHaveBeenCalled();
    expect(appointments.book).not.toHaveBeenCalled();
  });

  it('shows owner settings before setup and serializes blocks as instants', async () => {
    const { controller, business, token } = await setup();
    const view = await controller.get(token);
    expect(business.get).toHaveBeenCalledWith(ACTOR);
    expect(view.business).toBeUndefined();
    expect(view.blocks).toEqual([
      {
        id: REQUEST,
        staffMemberId: null,
        startsAt: START.toISOString(),
        endsAt: END.toISOString(),
      },
    ]);
    expect(view.access[0]).toMatchObject({
      accountId: ACTOR,
      isCurrentAccount: true,
    });

    await controller.saveBusiness(token, {
      name: ' Example Shop ',
      timeZone: TIME_ZONE,
      currency: 'gbp',
      slotIntervalMinutes: '15',
      bookingWindowDays: '0',
      accountId: TARGET,
    });
    expect(business.saveBusiness).toHaveBeenCalledWith(ACTOR, {
      name: 'Example Shop',
      timeZone: TIME_ZONE,
      currency: 'GBP',
      slotIntervalMinutes: 15,
      bookingWindowDays: 0,
    });
  });

  it('does not disclose account links or probe a target for non-owners', async () => {
    const { accounts, business, controller, token } = await setup('staff');
    const lookup = vi.spyOn(accounts, 'getAccountById');
    expect((await controller.get(token)).access).toEqual([]);
    await expect(
      controller.grantAccess(token, {
        accountId: TARGET,
        staffMemberId: MEMBER,
        role: 'staff',
      }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(lookup).not.toHaveBeenCalled();
    expect(business.grantAccess).not.toHaveBeenCalled();
  });

  it('grants access only to an existing account after checking owner access', async () => {
    const { accounts, business, controller, token } = await setup();
    const lookup = vi.spyOn(accounts, 'getAccountById');
    const grant = { accountId: TARGET, staffMemberId: MEMBER, role: 'staff' };
    await expect(controller.grantAccess(token, grant)).rejects.toBeInstanceOf(
      InputParseError,
    );
    expect(business.get).toHaveBeenCalledBefore(lookup);
    expect(business.grantAccess).not.toHaveBeenCalled();

    await accounts.createAccount(account(TARGET, 'target@example.com'));
    await controller.grantAccess(token, {
      ...grant,
      accountId: ` ${TARGET.toUpperCase()} `,
    });
    expect(lookup).toHaveBeenLastCalledWith(TARGET);
    expect(business.grantAccess).toHaveBeenCalledWith(ACTOR, grant);
    await controller.revokeAccess(token, TARGET);
    expect(business.revokeAccess).toHaveBeenCalledWith(ACTOR, TARGET);
  });

  it('passes manual appointments as local times using only the signed-in actor', async () => {
    const { controller, appointments, token } = await setup();
    await controller.book(token, {
      ...booking,
      mode: 'guest',
      accountId: TARGET,
    });
    expect(appointments.book).toHaveBeenCalledWith({
      ...booking,
      mode: 'staff',
      accountId: ACTOR,
      customer: { name: 'Sam Example', email: undefined, phone: PHONE },
    });

    await controller.reschedule(token, {
      id: APPOINTMENT,
      staffMemberId: MEMBER,
      startsAt: '2027-07-01T11:00',
      access: { kind: 'customer', accountId: TARGET },
    });
    expect(appointments.reschedule).toHaveBeenCalledWith({
      id: APPOINTMENT,
      staffMemberId: MEMBER,
      startsAt: '2027-07-01T11:00',
      access: { kind: 'staff', accountId: ACTOR },
    });

    for (const status of ['completed', 'no_show', 'cancelled']) {
      await controller.updateStatus(token, {
        id: APPOINTMENT,
        status,
        accountId: TARGET,
      });
      expect(appointments.updateStatus).toHaveBeenLastCalledWith({
        id: APPOINTMENT,
        status,
        access: { kind: 'staff', accountId: ACTOR },
      });
    }
  });

  it.each([
    { startsAt: '2027-07-01T10:00Z' },
    { startsAt: '2027-02-29T10:00' },
    { requestKey: 'not-a-request-key' },
    { customer: { name: 'Sam Example', email: '', phone: '' } },
  ])('does not forward malformed bookings (%o)', async (change) => {
    const { controller, appointments, token } = await setup();
    await expect(
      controller.book(token, { ...booking, ...change }),
    ).rejects.toBeInstanceOf(InputParseError);
    expect(appointments.book).not.toHaveBeenCalled();
  });

  it('forwards the schedule date and staff filter but omits internal appointment fields', async () => {
    const { controller, appointments, token } = await setup();
    const filter = { localDate: '2027-07-01', staffMemberId: MEMBER };
    const schedule = await controller.listSchedule(token, {
      ...filter,
      accountId: TARGET,
    });
    expect(appointments.listSchedule).toHaveBeenCalledWith({
      ...filter,
      accountId: ACTOR,
    });
    expect(schedule).toEqual({
      timeZone: TIME_ZONE,
      appointments: [
        {
          id: APPOINTMENT,
          staffMemberId: MEMBER,
          staffName: 'Alex Example',
          serviceId: SERVICE,
          serviceName: 'Haircut',
          customer: { name: 'Sam Example', phone: PHONE, email: null },
          startsAt: START.toISOString(),
          endsAt: END.toISOString(),
          priceMinor: 2000,
          currency: 'GBP',
          durationMinutes: 30,
          status: 'confirmed',
        },
      ],
    });
  });

  it('parses split working periods, including an end at midnight', async () => {
    const { business, controller, token } = await setup();
    await controller.replaceHours(token, {
      staffMemberId: MEMBER,
      hours: [
        { weekday: 1, startMinute: '09:00', endMinute: '12:00' },
        { weekday: 1, startMinute: '13:00', endMinute: '24:00' },
      ],
    });
    expect(business.replaceHours).toHaveBeenCalledWith(ACTOR, MEMBER, [
      { staffMemberId: MEMBER, weekday: 1, startMinute: 540, endMinute: 720 },
      { staffMemberId: MEMBER, weekday: 1, startMinute: 780, endMinute: 1440 },
    ]);
  });

  it('keeps schedule conflicts intact for the affected-appointments list', async () => {
    const { business, controller, token } = await setup();
    const conflict = new ScheduleConflictError([
      { id: APPOINTMENT, startsAt: START, staffMemberId: MEMBER },
    ]);
    business.addBlock.mockRejectedValueOnce(conflict);
    const closure = {
      staffMemberId: null,
      startsAt: LOCAL_START,
      endsAt: '2027-07-01T12:00',
    };
    await expect(controller.addBlock(token, closure)).rejects.toBe(conflict);
    expect(business.addBlock).toHaveBeenCalledWith(ACTOR, closure);
  });
});
