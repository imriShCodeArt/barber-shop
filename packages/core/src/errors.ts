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
