import { beforeAll, expect, it } from 'vitest';

import { getInjection } from '@/di/container';
import {
  AuthenticationError,
  SignInLimitError,
} from '@/src/entities/errors/auth';

const signInUseCase = getInjection('ISignInUseCase');
const signUpUseCase = getInjection('ISignUpUseCase');
const authenticationService = getInjection('IAuthenticationService');

beforeAll(async () => {
  await signUpUseCase({
    email: 'one@example.com',
    password: 'correct password',
  });
});

it('signs in with the right email and password', async () => {
  const { session, cookie } = await signInUseCase({
    email: 'one@example.com',
    password: 'correct password',
  });

  const found = await authenticationService.validateSession(cookie.value);
  expect(found.account.email).toBe('one@example.com');
  expect(found.session).toEqual(session);
});

it('accepts the email in any case', async () => {
  await expect(
    signInUseCase({ email: 'One@Example.com', password: 'correct password' }),
  ).resolves.toBeDefined();
});

it('refuses a wrong password', async () => {
  await expect(
    signInUseCase({ email: 'one@example.com', password: 'wrong password' }),
  ).rejects.toBeInstanceOf(AuthenticationError);
});

it('refuses an unknown email with the same error as a wrong password', async () => {
  const unknownEmail = await signInUseCase({
    email: 'nobody@example.com',
    password: 'correct password',
  }).catch((error: unknown) => error);
  const wrongPassword = await signInUseCase({
    email: 'one@example.com',
    password: 'wrong password',
  }).catch((error: unknown) => error);

  expect(unknownEmail).toBeInstanceOf(AuthenticationError);
  expect((unknownEmail as Error).message).toBe(
    (wrongPassword as Error).message,
  );
});

it('limits parallel attempts per normalized email without requiring an account', async () => {
  const attempts = await Promise.allSettled(
    Array.from({ length: 10 }, (_, i) =>
      signInUseCase({
        email:
          i % 2
            ? 'unknown-limited@example.com'
            : ' Unknown-Limited@EXAMPLE.com ',
        password: 'a wrong password',
      }),
    ),
  );
  const refused = attempts.filter(
    (result) =>
      result.status === 'rejected' && result.reason instanceof SignInLimitError,
  );
  expect(refused).toHaveLength(2);
  await expect(
    signInUseCase({ email: 'one@example.com', password: 'correct password' }),
  ).resolves.toBeDefined();
});
