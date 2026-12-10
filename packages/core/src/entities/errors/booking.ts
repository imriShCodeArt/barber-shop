import type { StartProblem } from '../rules/availability.js';

/** The service is not offered, or the staff member does not perform it or cannot be booked. */
export class NotBookableError extends Error {
  constructor(
    message = 'This service cannot be booked with this staff member',
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'NotBookableError';
  }
}

/** The requested start time cannot be booked. */
export class SlotUnavailableError extends Error {
  readonly reason: StartProblem;

  constructor(reason: StartProblem, options?: ErrorOptions) {
    super(`This time is not available (${reason})`, options);
    this.name = 'SlotUnavailableError';
    this.reason = reason;
  }
}

/** An appointment with the same request key already exists. */
export class DuplicateRequestError extends Error {
  constructor(
    message = 'This booking request was already made',
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'DuplicateRequestError';
  }
}
