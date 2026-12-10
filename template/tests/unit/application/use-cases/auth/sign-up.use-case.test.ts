import { expect, it } from 'vitest';

import { getInjection } from '@/di/container';
import { SESSION_COOKIE } from '@/config';
import { EmailTakenError } from '@/src/entities/errors/auth';

const signUpUseCase = getInjection('ISignUpUseCase');
const accountsRepository = getInjection('IAccountsRepository');
const authenticationService = getInjection('IAuthenticationService');

it('creates an account and signs it in', async () => {
  const { account, session, cookie } = await signUpUseCase({
    email: 'new@example.com',
    password: 'a long password',
  });

  expect(await accountsRepository.getAccountByEmail('new@example.com')).toEqual(
    account,
  );
  expect(session.accountId).toBe(account.id);
  expect(cookie.name).toBe(SESSION_COOKIE);
  expect(
    (await authenticationService.validateSession(cookie.value)).account,
  ).toEqual(account);
});

it('stores the email in lower case and the password only as a hash', async () => {
  const { account } = await signUpUseCase({
    email: '  Mixed.Case@Example.com ',
    password: 'a long password',
  });

  expect(account.email).toBe('mixed.case@example.com');
  expect(account.passwordHash).not.toBe('a long password');
  expect(
    await authenticationService.verifyPassword(
      'a long password',
      account.passwordHash,
    ),
  ).toBe(true);
});

it('refuses an email that already has an account, whatever its case', async () => {
  await signUpUseCase({
    email: 'taken@example.com',
    password: 'a long password',
  });

  await expect(
    signUpUseCase({ email: 'TAKEN@example.com', password: 'another password' }),
  ).rejects.toBeInstanceOf(EmailTakenError);
});
