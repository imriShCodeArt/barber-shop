/** Generic denial. Must not reveal whether a protected record exists. */
export class DenialError extends Error {
  readonly code = "DENIED" as const;

  constructor() {
    super("not authorized");
    this.name = "DenialError";
  }
}

export class ValidationError extends Error {
  readonly code = "INVALID" as const;

  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Details for an authorized schedule edit that was rejected without saving. */
export class ScheduleConflictError extends ValidationError {
  constructor(readonly conflicts: ReadonlyArray<{ appointmentId: string; start: Date }>) {
    super("resolve future bookings first");
    this.name = "ScheduleConflictError";
  }
}
