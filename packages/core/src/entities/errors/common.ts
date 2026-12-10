/** The input to a use case is malformed. */
export class InputParseError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'InputParseError';
  }
}

/** The business has not been set up yet. */
export class BusinessNotSetUpError extends Error {
  constructor(
    message = 'The business has not been set up',
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'BusinessNotSetUpError';
  }
}
