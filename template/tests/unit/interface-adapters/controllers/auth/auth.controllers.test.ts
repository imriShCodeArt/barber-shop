import { describe, expect, it } from 'vitest';

import { getInjection } from '@/di/container';
import { SESSION_COOKIE } from '@/config';
import {
  AuthenticationError,
  EmailTakenError,
  UnauthenticatedError,
} from '@/src/entities/errors/auth';
import { InputParseError } from '@/src/entities/errors/common';

const signUpController = getInjection('ISignUpController');
const signInController = getInjection('ISignInController');
const signOutController = getInjection('ISignOutController');
const getAccountController = getInjection('IGetAccountController');

const details = {
  email: 'owner@example.com',
  password: 'a long password',
  confirmPassword: 'a long password',
};

describe('signUpController', () => {
  it('returns a session cookie for the new account', async () => {
    const cookie = await signUpController(details);

    expect(cookie.name).toBe(SESSION_COOKIE);
    expect(await getAccountController(cookie.value)).toEqual({
      email: 'owner@example.com',
    });
  });

  it('refuses a second account with the same email', async () => {
    await expect(signUpController(details)).rejects.toBeInstanceOf(
      EmailTakenError,
    );
  });

  it.each([
    [
      'an invalid email',
      { ...details, email: 'not-an-email' },
      'Enter a valid email address',
    ],
    [
      'a missing email',
      { ...details, email: null },
      'Enter a valid email address',
    ],
    [
      'a short password',
      { ...details, password: 'short', confirmPassword: 'short' },
      'Use a password of 8 to 128 characters',
    ],
    [
      'passwords that differ',
      {
        ...details,
        email: 'other@example.com',
        confirmPassword: 'a different password',
      },
      'The passwords do not match',
    ],
  ])('refuses %s and says why', async (_case, input, message) => {
    const error = await signUpController(input).catch(
      (thrown: unknown) => thrown,
    );

    expect(error).toBeInstanceOf(InputParseError);
    expect((error as Error).message).toBe(message);
  });
});

describe('signInController', () => {
  it('returns a session cookie for the right email and password', async () => {
    const cookie = await signInController({
      email: ' Owner@Example.com ',
      password: 'a long password',
    });

    expect(await getAccountController(cookie.value)).toEqual({
      email: 'owner@example.com',
    });
  });

  it('refuses a wrong password', async () => {
    await expect(
      signInController({
        email: 'owner@example.com',
        password: 'a wrong password',
      }),
    ).rejects.toBeInstanceOf(AuthenticationError);
  });

  it('refuses missing details', async () => {
    await expect(
      signInController({ email: 'owner@example.com' }),
    ).rejects.toBeInstanceOf(InputParseError);
    await expect(
      signInController({ email: '', password: 'x' }),
    ).rejects.toBeInstanceOf(InputParseError);
  });
});

describe('getAccountController', () => {
  it('refuses a request without a session', async () => {
    await expect(getAccountController(undefined)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
    await expect(getAccountController('made-up-token')).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });
});

describe('signOutController', () => {
  it('ends the session', async () => {
    const cookie = await signInController({
      email: 'owner@example.com',
      password: 'a long password',
    });

    const blankCookie = await signOutController(cookie.value);

    expect(blankCookie).toMatchObject({ name: SESSION_COOKIE, value: '' });
    await expect(getAccountController(cookie.value)).rejects.toBeInstanceOf(
      UnauthenticatedError,
    );
  });
});
