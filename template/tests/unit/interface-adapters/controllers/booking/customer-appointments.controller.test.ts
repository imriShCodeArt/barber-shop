import {
  AccessDeniedError,
  InputParseError,
  type IManageAppointmentsUseCase,
  type ManagedAppointment,
} from '@clearweb/rails';
import { describe, expect, it, vi } from 'vitest';

import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { MockAuthenticationService } from '@/src/infrastructure/services/authentication.service.mock';
import { customerAppointmentsController } from '@/src/interface-adapters/controllers/booking/customer-appointments.controller';

const ID = 'edb58eac-5925-4def-bc71-ac3905f0803a';
const SERVICE = 'e1744f59-1b00-4ffb-aaa4-fc794e114f69';
const STAFF = 'd1a739da-a0ec-4b13-afa1-5d4de91e1d56';
const GUEST = 'a4'.repeat(32);
const START = '2027-03-01T10:00:00.000Z';

const booking = {
  serviceId: SERVICE,
  staffMemberId: STAFF,
  startsAt: START,
  requestKey: '61502478-6ded-4c33-917f-ee2cdbaf95b9',
  name: ' Sam Example ',
  email: 'booking@example.com',
  phone: ' ',
};
const appointment: ManagedAppointment = {
  id: ID,
  customerId: 'made-up-customer',
  customer: {
    id: 'made-up-customer',
    name: 'Sam Example',
    email: 'booking@example.com',
    phone: null,
  },
  serviceId: SERVICE,
  serviceName: 'Haircut',
  staffMemberId: STAFF,
  staffName: 'Alex Example',
  startsAt: new Date(START),
  endsAt: new Date('2027-03-01T10:45:00.000Z'),
  priceMinor: 2400,
  currency: 'GBP',
  durationMinutes: 45,
  status: 'confirmed',
  requestKey: booking.requestKey,
  createdAt: new Date('2027-02-25T09:00:00.000Z'),
};

async function setup() {
  const appointments = {
    issueGuestToken: vi
      .fn<IManageAppointmentsUseCase['issueGuestToken']>()
      .mockResolvedValue(GUEST),
    book: vi
      .fn<IManageAppointmentsUseCase['book']>()
      .mockResolvedValue(appointment),
    get: vi
      .fn<IManageAppointmentsUseCase['get']>()
      .mockResolvedValue(appointment),
    listMine: vi
      .fn<IManageAppointmentsUseCase['listMine']>()
      .mockResolvedValue([appointment]),
    listSchedule: vi.fn<IManageAppointmentsUseCase['listSchedule']>(),
    listRescheduleTimes: vi
      .fn<IManageAppointmentsUseCase['listRescheduleTimes']>()
      .mockResolvedValue([new Date(START)]),
    reschedule: vi
      .fn<IManageAppointmentsUseCase['reschedule']>()
      .mockResolvedValue(appointment),
    updateStatus: vi
      .fn<IManageAppointmentsUseCase['updateStatus']>()
      .mockResolvedValue({ ...appointment, status: 'cancelled' }),
    claimGuestAppointment: vi
      .fn<IManageAppointmentsUseCase['claimGuestAppointment']>()
      .mockResolvedValue(appointment),
  };
  const auth = new MockAuthenticationService();
  const account = {
    id: 'signed-in-account',
    email: 'account@example.com',
    passwordHash: 'not-a-real-password-hash',
    createdAt: new Date('2027-02-01T09:00:00.000Z'),
  };
  const { cookie } = await auth.createSession(account);
  return {
    controller: customerAppointmentsController(auth, appointments),
    appointments,
    sessionToken: cookie.value,
    account,
  };
}

describe('customerAppointmentsController', () => {
  it('uses the session account even when the booking input claims another identity', async () => {
    const { controller, appointments, sessionToken, account } = await setup();
    const input = {
      ...booking,
      accountId: 'claimed-account',
      mode: 'staff',
      guestToken: GUEST,
    };

    expect(await controller.book(sessionToken, input)).toMatchObject({
      isGuest: false,
      appointment: { id: ID, priceMinor: 2400, durationMinutes: 45 },
    });
    expect(appointments.book).toHaveBeenCalledExactlyOnceWith({
      mode: 'customer',
      accountId: account.id,
      serviceId: SERVICE,
      staffMemberId: STAFF,
      startsAt: START,
      requestKey: booking.requestKey,
      customer: {
        name: 'Sam Example',
        email: 'booking@example.com',
        phone: undefined,
      },
    });
  });

  it('passes the supplied guest secret for an anonymous booking and does not echo it', async () => {
    const { controller, appointments } = await setup();
    const input = { ...booking, guestToken: GUEST };

    const booked = await controller.book(undefined, input);
    expect(booked.isGuest).toBe(true);
    expect(JSON.stringify(booked)).not.toContain(GUEST);
    expect(appointments.book).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        mode: 'guest',
        guestToken: GUEST,
        requestKey: booking.requestKey,
      }),
    );
    expect(appointments.book.mock.calls[0]?.[0]).not.toHaveProperty(
      'accountId',
    );
  });

  it('rejects a guest booking with no valid secret and does not downgrade a stale signed-in form', async () => {
    const { controller, appointments } = await setup();
    await expect(
      controller.book('expired-session', booking),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(
      controller.book(undefined, { ...booking, guestToken: 'invalid' }),
    ).rejects.toBeInstanceOf(InputParseError);
    expect(appointments.book).not.toHaveBeenCalled();
  });

  it('lists only through the session identity and returns no contact details or booking key', async () => {
    const { controller, appointments, sessionToken, account } = await setup();

    expect(await controller.listMine(sessionToken)).toEqual({
      accountId: account.id,
      email: account.email,
      appointments: [
        {
          id: ID,
          serviceId: SERVICE,
          serviceName: 'Haircut',
          staffMemberId: STAFF,
          staffName: 'Alex Example',
          startsAt: START,
          endsAt: '2027-03-01T10:45:00.000Z',
          priceMinor: 2400,
          currency: 'GBP',
          durationMinutes: 45,
          status: 'confirmed',
        },
      ],
    });
    expect(appointments.listMine).toHaveBeenCalledExactlyOnceWith(account.id);
  });

  it('uses guest-link access for an explicit secret, or customer access when absent', async () => {
    const { controller, appointments, sessionToken, account } = await setup();
    await controller.get(sessionToken, { id: ID, guestToken: GUEST });
    await controller.get(sessionToken, { id: ID });

    expect(appointments.get).toHaveBeenNthCalledWith(1, {
      id: ID,
      access: { kind: 'guest', token: GUEST },
    });
    expect(appointments.get).toHaveBeenNthCalledWith(2, {
      id: ID,
      access: { kind: 'customer', accountId: account.id },
    });
  });

  it('rejects invalid management credentials and does not fall back to a valid session', async () => {
    const { controller, appointments, sessionToken } = await setup();
    await expect(
      controller.get(sessionToken, { id: ID, guestToken: 'bad-token' }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(
      controller.get(sessionToken, { id: 'bad-id', guestToken: GUEST }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(controller.get(undefined, { id: ID })).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    expect(appointments.get).not.toHaveBeenCalled();
  });

  it('forwards guest access to slots, rescheduling and cancellation', async () => {
    const { controller, appointments } = await setup();
    const input = { id: ID, guestToken: GUEST };
    const target = { id: ID, access: { kind: 'guest', token: GUEST } };
    const times = { staffMemberId: STAFF, localDate: '2027-03-01' };
    const reschedule = { staffMemberId: STAFF, startsAt: START };

    expect(
      await controller.listRescheduleTimes(undefined, { ...input, ...times }),
    ).toEqual([START]);
    await controller.reschedule(undefined, { ...input, ...reschedule });
    expect(await controller.cancel(undefined, input)).toMatchObject({
      status: 'cancelled',
    });

    expect(appointments.listRescheduleTimes).toHaveBeenCalledExactlyOnceWith({
      ...target,
      ...times,
    });
    expect(appointments.reschedule).toHaveBeenCalledExactlyOnceWith({
      ...target,
      ...reschedule,
    });
    expect(appointments.updateStatus).toHaveBeenCalledExactlyOnceWith({
      ...target,
      status: 'cancelled',
    });
  });

  it('claims a guest visit for the signed-in account and ignores any other identity', async () => {
    const { controller, appointments, sessionToken, account } = await setup();

    const saved = await controller.claim(sessionToken, {
      id: ID,
      guestToken: GUEST,
    });

    expect(saved).toMatchObject({
      id: ID,
      priceMinor: 2400,
      durationMinutes: 45,
      status: 'confirmed',
    });
    expect(JSON.stringify(saved)).not.toContain(GUEST);
    expect(appointments.claimGuestAppointment).toHaveBeenCalledExactlyOnceWith({
      accountId: account.id,
      id: ID,
      guestToken: GUEST,
    });
    await expect(
      controller.claim(undefined, { id: ID, guestToken: GUEST }),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(
      controller.claim(sessionToken, { id: ID }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(
      controller.claim(sessionToken, { id: ID, guestToken: 'bad-token' }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(appointments.claimGuestAppointment).toHaveBeenCalledOnce();
  });
});
