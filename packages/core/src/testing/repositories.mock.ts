import type { IAppointmentsRepository } from '../application/repositories/appointments.repository.interface.js';
import type { IBusinessRepository } from '../application/repositories/business.repository.interface.js';
import type { ICustomersRepository } from '../application/repositories/customers.repository.interface.js';
import type { IServicesRepository } from '../application/repositories/services.repository.interface.js';
import type { IStaffMembersRepository } from '../application/repositories/staff-members.repository.interface.js';
import {
  DuplicateRequestError,
  SlotUnavailableError,
} from '../entities/errors/booking.js';
import type { Appointment } from '../entities/models/appointment.js';
import type { ScheduleBlock } from '../entities/models/baseline.js';
import type { Business } from '../entities/models/business.js';
import type { Customer } from '../entities/models/customer.js';
import type { Service } from '../entities/models/service.js';
import type {
  ServiceAssignment,
  StaffMember,
  WorkingHours,
} from '../entities/models/staff-member.js';
import type { ITransaction } from '../entities/models/transaction.interface.js';
import {
  intervalsOverlap,
  type TimeInterval,
} from '../entities/rules/availability.js';

export class MockBusinessRepository implements IBusinessRepository {
  constructor(public business: Business | undefined = undefined) {}

  async getBusiness(): Promise<Business | undefined> {
    return this.business;
  }
}

export class MockServicesRepository implements IServicesRepository {
  constructor(public services: Service[] = []) {}

  async getService(id: string): Promise<Service | undefined> {
    return this.services.find((service) => service.id === id);
  }

  async listOfferedServices(): Promise<Service[]> {
    return this.services
      .filter((service) => service.offered)
      .sort((a, b) => a.name.localeCompare(b.name));
  }
}

export class MockStaffMembersRepository implements IStaffMembersRepository {
  constructor(
    public staffMembers: StaffMember[] = [],
    public assignments: ServiceAssignment[] = [],
    public workingHours: WorkingHours[] = [],
  ) {}

  async getStaffMember(id: string): Promise<StaffMember | undefined> {
    return this.staffMembers.find((staffMember) => staffMember.id === id);
  }

  async listBookableStaffMembers(): Promise<StaffMember[]> {
    return this.staffMembers
      .filter((staffMember) => staffMember.active && staffMember.bookable)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async listServiceAssignments(): Promise<ServiceAssignment[]> {
    return this.assignments;
  }

  async performsService(
    staffMemberId: string,
    serviceId: string,
  ): Promise<boolean> {
    return this.assignments.some(
      (assignment) =>
        assignment.staffMemberId === staffMemberId &&
        assignment.serviceId === serviceId,
    );
  }

  async listWorkingHours(staffMemberId: string): Promise<WorkingHours[]> {
    return this.workingHours.filter(
      (hours) => hours.staffMemberId === staffMemberId,
    );
  }
}

export class MockCustomersRepository implements ICustomersRepository {
  constructor(public customers: Customer[] = []) {}

  async createCustomer(customer: Customer): Promise<Customer> {
    this.customers.push(customer);
    return customer;
  }

  async deleteCustomer(id: string): Promise<void> {
    this.customers = this.customers.filter((customer) => customer.id !== id);
  }
}

/** Rejects overlaps and repeated request keys, as a real implementation must. */
export class MockAppointmentsRepository implements IAppointmentsRepository {
  constructor(
    public appointments: Appointment[] = [],
    public scheduleBlocks: ScheduleBlock[] = [],
  ) {}

  async createAppointment(appointment: Appointment): Promise<Appointment> {
    if (
      this.appointments.some(
        (other) => other.requestKey === appointment.requestKey,
      )
    ) {
      throw new DuplicateRequestError();
    }
    if (this.busyIntervals(appointment.staffMemberId, appointment).length > 0) {
      throw new SlotUnavailableError('taken');
    }
    this.appointments.push(appointment);
    return appointment;
  }

  async findAppointmentByRequestKey(
    requestKey: string,
  ): Promise<Appointment | undefined> {
    return this.appointments.find(
      (appointment) => appointment.requestKey === requestKey,
    );
  }

  async listBusyIntervals(
    staffMemberId: string,
    period: TimeInterval,
    _tx?: ITransaction,
    excludeAppointmentId?: string,
  ): Promise<TimeInterval[]> {
    return this.busyIntervals(staffMemberId, period, excludeAppointmentId);
  }

  private busyIntervals(
    staffMemberId: string,
    period: TimeInterval,
    excludeAppointmentId?: string,
  ): TimeInterval[] {
    return [
      ...this.appointments.filter(
        (appointment) =>
          appointment.staffMemberId === staffMemberId &&
          appointment.id !== excludeAppointmentId &&
          appointment.status !== 'cancelled' &&
          intervalsOverlap(appointment, period),
      ),
      ...this.scheduleBlocks.filter(
        (block) =>
          (block.staffMemberId === null ||
            block.staffMemberId === staffMemberId) &&
          intervalsOverlap(block, period),
      ),
    ].map(({ startsAt, endsAt }) => ({ startsAt, endsAt }));
  }
}
