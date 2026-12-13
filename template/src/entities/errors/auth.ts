/** The email or the password is wrong. The message does not say which. */
export class AuthenticationError extends Error {
  constructor(message = 'Incorrect email or password', options?: ErrorOptions) {
    super(message, options);
    this.name = 'AuthenticationError';
  }
}

export class SignInLimitError extends AuthenticationError {
  constructor() {
    super('Too many sign-in attempts. Try again in 15 minutes.');
    this.name = 'SignInLimitError';
  }
}

/** The request has no session, or its session has ended. */
export class UnauthenticatedError extends Error {
  constructor(message = 'Sign in to continue', options?: ErrorOptions) {
    super(message, options);
    this.name = 'UnauthenticatedError';
  }
}

export class EmailTakenError extends Error {
  constructor(
    message = 'An account with this email already exists',
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'EmailTakenError';
  }
}
