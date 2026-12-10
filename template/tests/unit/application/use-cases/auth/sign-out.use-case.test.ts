import { expect, it } from 'vitest';

import { getInjection } from '@/di/container';
import { SESSION_COOKIE } from '@/config';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

const signOutUseCase = getInjection('ISignOutUseCase');
const signUpUseCase = getInjection('ISignUpUseCase');
const authenticationService = getInjection('IAuthenticationService');

it('ends the session and returns a cookie that clears the browser', async () => {
  const { cookie } = await signUpUseCase({
    email: 'one@example.com',
    password: 'a long password',
  });

  const { blankCookie } = await signOutUseCase(cookie.value);

  expect(blankCookie).toMatchObject({ name: SESSION_COOKIE, value: '' });
  expect(blankCookie.attributes.expires.getTime()).toBeLessThan(Date.now());
  await expect(
    authenticationService.validateSession(cookie.value),
  ).rejects.toBeInstanceOf(UnauthenticatedError);
});

it('works when nobody is signed in', async () => {
  const { blankCookie } = await signOutUseCase(undefined);

  expect(blankCookie.value).toBe('');
});
