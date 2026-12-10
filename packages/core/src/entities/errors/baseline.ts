import type { Appointment } from '../models/appointment.js';

export class AccessDeniedError extends Error {
  constructor() {
    super('You do not have access to this resource.');
    this.name = 'AccessDeniedError';
  }
}

export class BaselineConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BaselineConflictError';
  }
}

export class GuestBookingTokenExpiredError extends AccessDeniedError {
  constructor() {
    super();
    this.name = 'GuestBookingTokenExpiredError';
  }
}

export class ScheduleConflictError extends BaselineConflictError {
  constructor(
    public readonly appointments: Pick<
      Appointment,
      'id' | 'startsAt' | 'staffMemberId'
    >[],
  ) {
    super(
      'Move or cancel the affected appointments before changing the schedule.',
    );
    this.name = 'ScheduleConflictError';
  }
}
