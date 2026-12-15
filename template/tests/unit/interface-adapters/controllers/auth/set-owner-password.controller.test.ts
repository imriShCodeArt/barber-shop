import { describe, expect, it, vi } from 'vitest';

import { getInjection } from '@/di/container';
import { setOwnerPasswordUseCase } from '@/src/application/use-cases/auth/set-owner-password.use-case';
import { setOwnerPasswordController } from '@/src/interface-adapters/controllers/auth/set-owner-password.controller';

const token = 'A'.repeat(43);
const password = 'example-owner-password';
const validInput = { token, password, confirmPassword: password };

function controllerFor(claimed: boolean) {
  const claim = vi.fn(async (_token: string, hash: () => Promise<string>) => {
    if (claimed) await hash();
    return claimed;
  });
  const hashPassword = vi.fn(async () => 'example-salted-hash');
  const markChooseOnNextSignIn = vi.fn(async () => {});
  const useCase = setOwnerPasswordUseCase(
    { claim },
    { hashPassword },
    {
      markChooseOnNextSignIn,
    },
  );
  const controller = setOwnerPasswordController(
    getInjection('IInstrumentationService'),
    useCase,
  );
  return { controller, claim, hashPassword, markChooseOnNextSignIn };
}

describe('setOwnerPasswordController', () => {
  it.each([null, 'missing-characters', `${token}\n`, `${token.slice(1)}#`])(
    'rejects malformed or missing credentials before calling the repository',
    async (badToken) => {
      const { controller, claim } = controllerFor(true);
      expect(await controller({ ...validInput, token: badToken })).toMatch(
        /invalid, expired or already used/,
      );
      expect(claim).not.toHaveBeenCalled();
    },
  );

  it.each(['a'.repeat(7), 'a'.repeat(129)])(
    'enforces the sign-up password length limits',
    async (badPassword) => {
      const { controller, claim } = controllerFor(true);
      expect(
        await controller({
          ...validInput,
          password: badPassword,
          confirmPassword: badPassword,
        }),
      ).toBe('Use a password of 8 to 128 characters.');
      expect(claim).not.toHaveBeenCalled();
    },
  );

  it('requires an exact password repeat before trying to claim the link', async () => {
    const { controller, claim } = controllerFor(true);
    expect(await controller({ ...validInput, confirmPassword: null })).toBe(
      'The passwords do not match.',
    );
    expect(claim).not.toHaveBeenCalled();
  });

  it('returns a generic error for a rejected link and does not hash the password', async () => {
    const { controller, claim, hashPassword, markChooseOnNextSignIn } =
      controllerFor(false);
    const error = await controller(validInput);
    expect(error).toMatch(/invalid, expired or already used/);
    expect(error).not.toContain(token);
    expect(error).not.toContain(password);
    expect(claim).toHaveBeenCalledWith(token, expect.any(Function));
    expect(hashPassword).not.toHaveBeenCalled();
    expect(markChooseOnNextSignIn).not.toHaveBeenCalled();
  });

  it('allows the repository to hash the password without returning a secret or session', async () => {
    const { controller, claim, hashPassword, markChooseOnNextSignIn } =
      controllerFor(true);
    expect(await controller(validInput)).toBeUndefined();
    expect(claim).toHaveBeenCalledWith(token, expect.any(Function));
    expect(hashPassword).toHaveBeenCalledExactlyOnceWith(password);
    expect(markChooseOnNextSignIn).toHaveBeenCalledOnce();
  });

  it('is bound in the authentication container', async () => {
    expect(
      await getInjection('ISetOwnerPasswordController')(validInput),
    ).toMatch(/invalid, expired or already used/);
  });
});
