import { expect, it } from 'vitest';

import type { Database } from '@/drizzle';
import { AuthenticationService } from '@/src/infrastructure/services/authentication.service';

// Hashing a password does not use the database.
const authenticationService = new AuthenticationService(
  undefined as unknown as Database,
);

it('verifies the password that was hashed, and no other', async () => {
  const hash = await authenticationService.hashPassword(
    'correct horse battery staple',
  );

  expect(
    await authenticationService.verifyPassword(
      'correct horse battery staple',
      hash,
    ),
  ).toBe(true);
  expect(
    await authenticationService.verifyPassword(
      'correct horse battery stapl',
      hash,
    ),
  ).toBe(false);
});

it('does not keep the password in the hash and salts every hash', async () => {
  const first = await authenticationService.hashPassword(
    'correct horse battery staple',
  );
  const second = await authenticationService.hashPassword(
    'correct horse battery staple',
  );

  expect(first).not.toContain('correct horse');
  expect(first).not.toBe(second);
});

it('rejects a stored value that is not one of its hashes', async () => {
  expect(await authenticationService.verifyPassword('anything', '')).toBe(
    false,
  );
  expect(
    await authenticationService.verifyPassword('anything', 'plain:anything'),
  ).toBe(false);
});
