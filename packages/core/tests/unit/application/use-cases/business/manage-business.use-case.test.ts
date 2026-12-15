import { describe, expect, it, vi } from 'vitest';

import type { IBaselineRepository } from '../../../../../src/application/repositories/baseline.repository.interface.js';
import type { ITransactionManagerService } from '../../../../../src/application/services/transaction-manager.service.interface.js';
import {
  initializeBusinessUseCase,
  manageBusinessUseCase,
} from '../../../../../src/application/use-cases/business/manage-business.use-case.js';
import {
  AccessDeniedError,
  BaselineConflictError,
  ScheduleConflictError,
} from '../../../../../src/entities/errors/baseline.js';
import {
  BusinessNotSetUpError,
  InputParseError,
} from '../../../../../src/entities/errors/common.js';
import type { Appointment } from '../../../../../src/entities/models/appointment.js';
import type {
  ScheduleBlock,
  StaffAccess,
} from '../../../../../src/entities/models/baseline.js';
import type { Business } from '../../../../../src/entities/models/business.js';
import type { ITransaction } from '../../../../../src/entities/models/transaction.interface.js';
import { MockStaffMembersRepository } from '../../../../../src/testing/index.js';
import { alex, business, haircut } from '../../../support.js';

const OWNER = 'owner-account';
const EMPLOYEE = 'employee-account';
const OUTSIDER = 'unlinked-account';
const other = {
  ...alex,
  id: '2e3d4c5b-6a79-4876-aa0b-1c2d3e4f5a6b',
  name: 'Taylor',
};
const ownerAccess = {
  accountId: OWNER,
  staffMemberId: alex.id,
  role: 'owner',
} as const;
const staffAccess = {
  accountId: EMPLOYEE,
  staffMemberId: other.id,
  role: 'staff',
} as const;

/** Monday hours in London. */
const hours = (startMinute: number, endMinute: number) => ({
  staffMemberId: alex.id,
  weekday: 1,
  startMinute,
  endMinute,
});

function appointment(changes: Partial<Appointment> = {}): Appointment {
  return {
    id: crypto.randomUUID(),
    customerId: crypto.randomUUID(),
    serviceId: haircut.id,
    staffMemberId: alex.id,
    startsAt: new Date('2027-07-05T09:00Z'), // 10:00 in London.
    endsAt: new Date('2027-07-05T09:30Z'),
    priceMinor: haircut.priceMinor,
    currency: business.currency,
    durationMinutes: haircut.durationMinutes,
    status: 'confirmed',
    requestKey: crypto.randomUUID(),
    createdAt: new Date('2027-06-25T10:00Z'),
    ...changes,
  };
}

function affected({ id, startsAt, staffMemberId }: Appointment) {
  return { id, startsAt, staffMemberId };
}

function setup(configured = true) {
  const staff = new MockStaffMembersRepository(
    configured ? [{ ...alex }, { ...other }] : [],
    configured ? [{ staffMemberId: alex.id, serviceId: haircut.id }] : [],
    configured ? [hours(540, 1020)] : [],
  );
  const initialBusiness: Business | undefined = configured
    ? { ...business }
    : undefined;
  const state = {
    business: initialBusiness,
    services: new Map(configured ? [[haircut.id, { ...haircut }]] : []),
    access: new Map<string, StaffAccess>(
      configured
        ? [
            [OWNER, ownerAccess],
            [EMPLOYEE, staffAccess],
          ]
        : [],
    ),
    appointments: [] as Appointment[],
    blocks: new Map<string, ScheduleBlock>(),
  };
  let active:
    { tx: ITransaction; mode: 'configuration' | undefined } | undefined;
  const transactionManager: ITransactionManagerService = {
    async startTransaction<T>(
      callback: (tx: ITransaction) => Promise<T>,
      parent?: ITransaction,
      mode?: 'configuration',
    ) {
      expect(parent).toBeUndefined();
      expect(active).toBeUndefined();
      const tx = {};
      active = { tx, mode };
      try {
        return await callback(tx);
      } finally {
        active = undefined;
      }
    },
  };
  function checkTx(tx?: ITransaction, exclusive = false) {
    expect(active).toBeDefined();
    expect(tx).toBe(active?.tx);
    if (exclusive) {
      expect(active?.mode).toBe('configuration');
    }
  }
  const unexpected = () => {
    throw new Error('Unrelated repository operation');
  };
  const repo = {
    async getStaffAccess(accountId, tx) {
      checkTx(tx);
      return state.access.get(accountId);
    },
    listStaffAccess: vi.fn(async (tx?: ITransaction) => {
      checkTx(tx);
      return Array.from(state.access.values());
    }),
    saveStaffAccess: vi.fn<IBaselineRepository['saveStaffAccess']>(
      async (access, tx) => {
        checkTx(tx, true);
        expect(await staff.getStaffMember(access.staffMemberId)).toBeDefined();
        state.access.set(access.accountId, access);
      },
    ),
    async deleteStaffAccess(accountId, tx) {
      checkTx(tx, true);
      state.access.delete(accountId);
    },
    lockCustomerAccount: unexpected,
    getCustomerForAccount: unexpected,
    linkCustomerAccount: unexpected,
    getAccountIdForCustomer: unexpected,
    moveAppointmentToCustomer: unexpected,
    getManagedAppointment: unexpected,
    listCustomerAppointments: unexpected,
    listSchedule: unexpected,
    updateAppointment: unexpected,
    getGuestTokenHash: unexpected,
    issueGuestTokenHash: unexpected,
    consumeGuestTokenHash: unexpected,
    saveGuestTokenHash: unexpected,
    async hasAppointments(tx) {
      checkTx(tx, true);
      return state.appointments.length > 0;
    },
    async listConfirmedAppointments(staffMemberId, tx) {
      checkTx(tx, true);
      return state.appointments.filter(
        (a) =>
          a.status === 'confirmed' &&
          (staffMemberId === null || a.staffMemberId === staffMemberId),
      );
    },
    async listServices(tx) {
      checkTx(tx);
      return Array.from(state.services.values());
    },
    async listStaffMembers(tx) {
      checkTx(tx);
      return staff.staffMembers;
    },
    async listAssignedServices(staffMemberId, tx) {
      checkTx(tx);
      return staff.assignments
        .filter((entry) => entry.staffMemberId === staffMemberId)
        .map((entry) => entry.serviceId);
    },
    async saveBusiness(value, tx) {
      checkTx(tx, true);
      state.business = value;
    },
    async saveService(value, tx) {
      checkTx(tx, true);
      state.services.set(value.id, value);
    },
    saveStaffMember: vi.fn<IBaselineRepository['saveStaffMember']>(
      async (member, serviceIds, tx) => {
        checkTx(tx, true);
        staff.staffMembers = [
          ...staff.staffMembers.filter((entry) => entry.id !== member.id),
          member,
        ];
        staff.assignments = [
          ...staff.assignments.filter(
            (entry) => entry.staffMemberId !== member.id,
          ),
          ...serviceIds.map((serviceId) => ({
            staffMemberId: member.id,
            serviceId,
          })),
        ];
      },
    ),
    async replaceWorkingHours(staffMemberId, value, tx) {
      checkTx(tx, true);
      staff.workingHours = [
        ...staff.workingHours.filter(
          (entry) => entry.staffMemberId !== staffMemberId,
        ),
        ...value,
      ];
    },
    async listScheduleBlocks(tx) {
      checkTx(tx);
      return Array.from(state.blocks.values());
    },
    async addScheduleBlock(block, tx) {
      checkTx(tx, true);
      state.blocks.set(block.id, block);
    },
    async deleteScheduleBlock(id, tx) {
      checkTx(tx, true);
      state.blocks.delete(id);
    },
  } satisfies IBaselineRepository;
  const businessRepository = {
    async getBusiness(tx?: ITransaction) {
      checkTx(tx);
      return state.business;
    },
  };
  const manage = manageBusinessUseCase(
    repo,
    businessRepository,
    staff,
    transactionManager,
  );
  const initialize = initializeBusinessUseCase(
    repo,
    businessRepository,
    transactionManager,
  );
  return { manage, initialize, state, staff, repo };
}

const overlappingBlock = {
  staffMemberId: null,
  startsAt: '2027-07-05T09:55',
  endsAt: '2027-07-05T10:15',
};

describe('manageBusinessUseCase', () => {
  const initial = {
    business,
    owner: { accountId: OWNER, name: 'Example Owner' },
    services: [haircut],
    staff: [
      {
        ...alex,
        serviceIds: [haircut.id],
        hours: [hours(540, 720), hours(720, 1020)],
      },
    ],
  };

  it('initializes the business, service, hours and nonbookable owner once', async () => {
    const { manage, initialize } = setup(false);
    await initialize(initial);
    await expect(manage.get(OWNER)).resolves.toMatchObject({
      business,
      role: 'owner',
      services: [haircut],
      staff: [
        { ...alex, hours: [hours(540, 1020)] },
        { name: initial.owner.name, active: true, bookable: false, hours: [] },
      ],
      access: [{ accountId: OWNER, role: 'owner' }],
    });
    await expect(
      initialize({
        ...initial,
        business: { ...business, name: 'Unwanted replacement' },
      }),
    ).rejects.toBeInstanceOf(BaselineConflictError);
    await expect(manage.get(OWNER)).resolves.toMatchObject({ business });
  });

  it('validates the entire setup before any write', async () => {
    const { initialize, state, staff, repo } = setup(false);
    for (const input of [
      { ...initial, business: { ...business, timeZone: '+04:00' } },
      { ...initial, services: [haircut, haircut] },
      { ...initial, services: [] },
      {
        ...initial,
        staff: [
          { ...initial.staff[0]!, hours: [hours(540, 900), hours(870, 1020)] },
        ],
      },
    ]) {
      await expect(initialize(input)).rejects.toBeInstanceOf(InputParseError);
    }
    expect(state.business).toBeUndefined();
    expect(state.services.size).toBe(0);
    expect(staff.staffMembers).toEqual([]);
    expect(repo.saveStaffAccess).not.toHaveBeenCalled();
  });

  it('only reads access links for an owner', async () => {
    const { manage, repo } = setup();

    await expect(manage.get(OUTSIDER)).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
    await expect(manage.get(EMPLOYEE)).resolves.toMatchObject({
      role: 'staff',
      business,
      services: [haircut],
      staff: [
        { ...alex, serviceIds: [haircut.id], hours: [hours(540, 1020)] },
        { ...other, serviceIds: [], hours: [] },
      ],
      blocks: [],
      access: [],
    });
    expect(repo.listStaffAccess).not.toHaveBeenCalled();
    await expect(manage.get(OWNER)).resolves.toMatchObject({
      role: 'owner',
      access: [ownerAccess, staffAccess],
    });
  });

  it('requires staff access on every configuration write', async () => {
    const { manage } = setup();
    const writes = [
      () => manage.saveBusiness(OUTSIDER, business),
      () => manage.saveService(OUTSIDER, haircut),
      () => manage.saveStaff(OUTSIDER, { ...alex, serviceIds: [] }),
      () => manage.replaceHours(OUTSIDER, alex.id, []),
      () => manage.addBlock(OUTSIDER, overlappingBlock),
      () => manage.removeBlock(OUTSIDER, alex.id),
      () => manage.grantAccess(OUTSIDER, staffAccess),
      () => manage.revokeAccess(OUTSIDER, EMPLOYEE),
    ];
    for (const write of writes) {
      await expect(write()).rejects.toBeInstanceOf(AccessDeniedError);
    }
    await expect(manage.get('  ')).rejects.toBeInstanceOf(InputParseError);
  });

  it('bootstraps a nonbookable owner once, without requiring an existing business', async () => {
    const { manage, repo } = setup(false);
    await expect(
      manage.bootstrapOwner({ accountId: OWNER, name: ' ' }),
    ).rejects.toBeInstanceOf(InputParseError);
    await manage.bootstrapOwner({ accountId: OWNER, name: '  Robin  ' });
    const config = await manage.get(OWNER);
    expect(config).toMatchObject({
      role: 'owner',
      business: undefined,
      staff: [
        {
          name: 'Robin',
          active: true,
          bookable: false,
          hours: [],
          serviceIds: [],
        },
      ],
      access: [
        { accountId: OWNER, staffMemberId: config.staff[0]?.id, role: 'owner' },
      ],
    });
    await manage.bootstrapOwner({
      accountId: OWNER,
      name: 'Ignored on a retry',
    });
    await expect(
      manage.bootstrapOwner({ accountId: EMPLOYEE, name: 'Taylor' }),
    ).rejects.toBeInstanceOf(BaselineConflictError);
    expect(repo.saveStaffMember).toHaveBeenCalledTimes(1);
    expect(repo.saveStaffAccess).toHaveBeenCalledTimes(1);
    await expect(manage.get(OWNER)).resolves.toEqual(config);

    await expect(
      manage.addBlock(OWNER, overlappingBlock),
    ).rejects.toBeInstanceOf(BusinessNotSetUpError);
    await manage.saveBusiness(OWNER, business);
    await expect(manage.get(OWNER)).resolves.toMatchObject({ business });
  });

  it('protects owner operations and allows handing off ownership without touching staff or bookings', async () => {
    const { manage, state, staff } = setup();
    const booking = appointment();
    state.appointments.push(booking);
    const downgrade = { ...ownerAccess, role: 'staff' } as const;

    await expect(
      manage.grantAccess(EMPLOYEE, { ...staffAccess, role: 'owner' }),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(manage.revokeAccess(EMPLOYEE, OWNER)).rejects.toBeInstanceOf(
      AccessDeniedError,
    );
    await expect(manage.grantAccess(OWNER, downgrade)).rejects.toBeInstanceOf(
      BaselineConflictError,
    );
    await expect(manage.revokeAccess(OWNER, OWNER)).rejects.toBeInstanceOf(
      BaselineConflictError,
    );
    await expect(
      manage.grantAccess(OWNER, { ...staffAccess, accountId: OUTSIDER }),
    ).rejects.toBeInstanceOf(BaselineConflictError);
    await expect(
      manage.grantAccess(OWNER, { ...staffAccess, staffMemberId: haircut.id }),
    ).rejects.toBeInstanceOf(InputParseError);

    await manage.grantAccess(OWNER, { ...staffAccess, role: 'owner' });
    await manage.grantAccess(OWNER, downgrade);
    await manage.revokeAccess(EMPLOYEE, OWNER);
    await manage.revokeAccess(EMPLOYEE, OWNER); // Retry is harmless.
    await expect(manage.get(OWNER)).rejects.toBeInstanceOf(AccessDeniedError);
    await expect(manage.get(EMPLOYEE)).resolves.toMatchObject({
      role: 'owner',
      access: [{ ...staffAccess, role: 'owner' }],
    });
    expect(staff.staffMembers).toEqual([alex, other]);
    expect(state.appointments).toEqual([booking]);
  });

  it('allows valid currency and zone changes before any appointment exists', async () => {
    const { manage, state } = setup();
    await manage.saveBusiness(EMPLOYEE, {
      ...business,
      timeZone: 'Asia/Kolkata',
      currency: ' inr ',
    });
    expect(state.business).toMatchObject({
      timeZone: 'Asia/Kolkata',
      currency: 'INR',
    });
  });

  it.each(['confirmed', 'completed', 'no_show', 'cancelled'] as const)(
    'locks currency and time zone with a %s appointment but still allows policy changes',
    async (status) => {
      const { manage, state } = setup();
      state.appointments.push(appointment({ status }));
      const snapshot = structuredClone(state.appointments);

      await expect(
        manage.saveBusiness(OWNER, { ...business, currency: 'USD' }),
      ).rejects.toBeInstanceOf(BaselineConflictError);
      await expect(
        manage.saveBusiness(OWNER, {
          ...business,
          timeZone: 'America/New_York',
        }),
      ).rejects.toBeInstanceOf(BaselineConflictError);
      expect(state.business).toEqual(business);
      await manage.saveBusiness(EMPLOYEE, {
        ...business,
        name: 'New name',
        slotIntervalMinutes: 20,
        bookingWindowDays: 0,
      });
      expect(state.business).toMatchObject({
        name: 'New name',
        slotIntervalMinutes: 20,
        bookingWindowDays: 0,
      });
      expect(state.appointments).toEqual(snapshot);
    },
  );

  it.each([
    { name: ' ' },
    { timeZone: 'Nowhere/Midnight' },
    { timeZone: '+04:30' },
    { currency: 'ZZZ' },
    { slotIntervalMinutes: 0 },
    { slotIntervalMinutes: 2_147_483_648 },
    { bookingWindowDays: -1 },
    { bookingWindowDays: 0.5 },
  ])('rejects invalid business settings %o', async (changes) => {
    const { manage, state } = setup();
    await expect(
      manage.saveBusiness(OWNER, { ...business, ...changes }),
    ).rejects.toBeInstanceOf(InputParseError);
    expect(state.business).toEqual(business);
  });

  it('creates a service, replaces assignments, and preserves booked terms and access after service or staff edits', async () => {
    const { manage, state, staff } = setup();
    state.appointments.push(appointment());
    const snapshot = structuredClone(state.appointments);

    await manage.saveService(EMPLOYEE, {
      name: 'New service',
      durationMinutes: 45,
      priceMinor: 0,
      offered: true,
    });
    const [existing, added] = state.services.values();
    expect(existing).toEqual(haircut);
    expect(added).toMatchObject({
      id: expect.any(String),
      name: 'New service',
    });
    await manage.saveService(EMPLOYEE, {
      ...haircut,
      durationMinutes: 60,
      priceMinor: 4500,
      offered: false,
    });
    await manage.saveStaff(EMPLOYEE, {
      ...alex,
      active: false,
      bookable: false,
      serviceIds: [added!.id, added!.id],
    });
    expect(state.services.get(haircut.id)).toMatchObject({
      durationMinutes: 60,
      priceMinor: 4500,
      offered: false,
    });
    expect(staff.assignments).toEqual([
      { staffMemberId: alex.id, serviceId: added!.id },
    ]);
    expect(await staff.listBookableStaffMembers()).toEqual([other]);
    await expect(manage.get(OWNER)).resolves.toMatchObject({ role: 'owner' });
    expect(state.appointments).toEqual(snapshot);
  });

  it('rejects invalid service values and missing service assignments', async () => {
    const { manage, state, staff } = setup();
    for (const changes of [
      { priceMinor: -1 },
      { priceMinor: 2_147_483_648 },
      { durationMinutes: 1.5 },
      { durationMinutes: 0 },
    ]) {
      await expect(
        manage.saveService(EMPLOYEE, { ...haircut, ...changes }),
      ).rejects.toBeInstanceOf(InputParseError);
    }
    await expect(
      manage.saveStaff(OWNER, { ...alex, serviceIds: [other.id] }),
    ).rejects.toBeInstanceOf(InputParseError);
    expect(state.services.get(haircut.id)).toEqual(haircut);
    expect(staff.assignments).toEqual([
      { staffMemberId: alex.id, serviceId: haircut.id },
    ]);
  });

  it('sorts and merges adjacent hours before checking appointments, and retains breaks', async () => {
    const { manage, state, staff } = setup();
    state.appointments.push(appointment());

    const replacement = [hours(750, 900), hours(615, 720), hours(540, 615)];
    await manage.replaceHours(EMPLOYEE, alex.id, replacement);
    expect(await staff.listWorkingHours(alex.id)).toEqual([
      hours(540, 720),
      hours(750, 900),
    ]);
    expect(replacement).toEqual([
      hours(750, 900),
      hours(615, 720),
      hours(540, 615),
    ]);
  });

  it('reports only confirmed appointments of the affected member that do not fit the new hours', async () => {
    const { manage, state, staff } = setup();
    const conflict = appointment();
    state.appointments.push(
      conflict,
      appointment({
        startsAt: new Date('2027-07-05T08:30Z'),
        endsAt: new Date('2027-07-05T09:00Z'),
      }),
      appointment({ status: 'cancelled' }),
      appointment({ status: 'completed' }),
      appointment({ staffMemberId: other.id }),
    );
    const snapshot = structuredClone(state.appointments);

    const change = manage.replaceHours(EMPLOYEE, alex.id, [
      hours(540, 600),
      hours(615, 720),
    ]);
    await expect(change).rejects.toBeInstanceOf(ScheduleConflictError);
    await expect(change).rejects.toMatchObject({
      appointments: [affected(conflict)],
    });
    expect(await staff.listWorkingHours(alex.id)).toEqual([hours(540, 1020)]);
    expect(state.appointments).toEqual(snapshot);
  });

  it('rejects overlaps, mismatched members and invalid times in weekly hours', async () => {
    const { manage, staff } = setup();
    for (const replacement of [
      [hours(540, 660), hours(630, 680)],
      [hours(540, 540)],
      [hours(540, 1441)],
      [{ ...hours(540, 660), staffMemberId: other.id }],
    ]) {
      await expect(
        manage.replaceHours(EMPLOYEE, alex.id, replacement),
      ).rejects.toBeInstanceOf(InputParseError);
    }
    expect(await staff.listWorkingHours(alex.id)).toEqual([hours(540, 1020)]);
  });

  it('reports all staff affected by a closure and only the selected staff member for time off', async () => {
    const { manage, state } = setup();
    const first = appointment();
    const second = appointment({ staffMemberId: other.id });
    state.appointments.push(
      first,
      second,
      appointment({ status: 'cancelled' }),
      appointment({ status: 'no_show' }),
    );

    await expect(
      manage.addBlock(EMPLOYEE, overlappingBlock),
    ).rejects.toMatchObject({
      name: 'ScheduleConflictError',
      appointments: [affected(first), affected(second)],
    });
    await expect(
      manage.addBlock(EMPLOYEE, {
        ...overlappingBlock,
        staffMemberId: alex.id,
      }),
    ).rejects.toMatchObject({
      name: 'ScheduleConflictError',
      appointments: [affected(first)],
    });
    expect(state.blocks.size).toBe(0);
  });

  it('stores local block endpoints as instants, allows touching endpoints, and removes blocks without editing appointments', async () => {
    const { manage, state } = setup();
    state.appointments.push(appointment());
    const snapshot = structuredClone(state.appointments);
    await manage.addBlock(EMPLOYEE, {
      staffMemberId: alex.id,
      startsAt: '2027-07-05T09:30',
      endsAt: '2027-07-05T10:00',
    });
    const [block] = state.blocks.values();
    expect(block).toMatchObject({
      staffMemberId: alex.id,
      startsAt: new Date('2027-07-05T08:30Z'),
      endsAt: new Date('2027-07-05T09:00Z'),
    });
    await expect(manage.get(EMPLOYEE)).resolves.toMatchObject({
      blocks: [block],
    });
    await manage.removeBlock(EMPLOYEE, block!.id);
    expect(state.blocks.size).toBe(0);
    expect(state.appointments).toEqual(snapshot);
  });

  it.each([
    ['2027-03-28T01:15', '2027-03-28T02:15'], // Skipped in London.
    ['2027-10-31T00:15', '2027-10-31T01:15'], // Repeated in London.
    ['2027-02-29T10:00', '2027-02-29T10:30'],
    ['2027-07-05T10:00Z', '2027-07-05T10:30Z'],
    ['2027-07-05T10:30', '2027-07-05T10:00'],
  ])(
    'rejects invalid local block endpoints %s and %s',
    async (startsAt, endsAt) => {
      const { manage, state } = setup();
      await expect(
        manage.addBlock(OWNER, { staffMemberId: null, startsAt, endsAt }),
      ).rejects.toBeInstanceOf(InputParseError);
      expect(state.blocks.size).toBe(0);
    },
  );
});
