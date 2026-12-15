import { AccessDeniedError } from '@clearweb/rails';
import { describe, expect, it, vi } from 'vitest';

import { getInjection } from '@/di/container';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import type { IPresentationUseCase } from '@/src/application/use-cases/presentation/presentation.use-case';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { InputParseError } from '@/src/entities/errors/common';
import type {
  PresentationRecord,
  UiTemplateId,
} from '@/src/entities/models/presentation';
import { presentationController } from '@/src/interface-adapters/controllers/presentation/presentation.controller';

const account = {
  id: '00000000-0000-4000-8000-000000000001',
  email: 'owner@example.test',
  passwordHash: 'hashed:example',
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
};

function controllerFor(role: 'owner' | 'staff' | 'none') {
  const record: PresentationRecord = {
    template: null,
    chooseOnNextSignIn: true,
  };
  const select = vi.fn(async (template: UiTemplateId) => {
    record.template = template;
    record.chooseOnNextSignIn = false;
  });
  const presentation = {
    get: vi.fn(async () => ({ ...record })),
    select,
    markChooseOnNextSignIn: vi.fn(async () => {
      record.chooseOnNextSignIn = true;
    }),
  } satisfies IPresentationUseCase;
  const authenticationService = {
    validateSession: vi.fn(async (token: string) => {
      if (token !== 'session-token') throw new UnauthenticatedError();
      return {
        account,
        session: {
          id: token,
          accountId: account.id,
          expiresAt: new Date('2026-01-02T00:00:00.000Z'),
        },
      };
    }),
  } as unknown as Pick<IAuthenticationService, 'validateSession'>;
  const business = {
    get: vi.fn(async () => {
      if (role === 'none') throw new AccessDeniedError();
      return { role };
    }),
  };
  return {
    controller: presentationController(
      authenticationService,
      business as never,
      presentation,
    ),
    select,
    record,
  };
}

describe('presentationController', () => {
  it('reads the saved layout without a session', async () => {
    const { controller, record } = controllerFor('owner');
    record.template = 'front-desk';
    expect(await controller.current()).toBe('front-desk');
  });

  it('prompts an owner who has not chosen, and ignores everyone else', async () => {
    const owner = controllerFor('owner');
    expect(await owner.controller.shouldPromptOwner('session-token')).toBe(
      true,
    );
    expect(await owner.controller.shouldPromptOwner(undefined)).toBe(false);

    const staff = controllerFor('staff');
    expect(await staff.controller.shouldPromptOwner('session-token')).toBe(
      false,
    );
    const customer = controllerFor('none');
    expect(await customer.controller.shouldPromptOwner('session-token')).toBe(
      false,
    );
  });

  it('lets only an owner save a known layout', async () => {
    const owner = controllerFor('owner');
    await owner.controller.select('session-token', 'solo-practice');
    expect(owner.select).toHaveBeenCalledExactlyOnceWith('solo-practice');
    expect(owner.record).toMatchObject({
      template: 'solo-practice',
      chooseOnNextSignIn: false,
    });

    const staff = controllerFor('staff');
    await expect(
      staff.controller.select('session-token', 'team-studio'),
    ).rejects.toBeInstanceOf(AccessDeniedError);
    expect(staff.select).not.toHaveBeenCalled();

    const unsigned = controllerFor('owner');
    await expect(
      unsigned.controller.select(undefined, 'front-desk'),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
    await expect(
      unsigned.controller.select('session-token', 'not-a-layout'),
    ).rejects.toBeInstanceOf(InputParseError);
    expect(unsigned.select).not.toHaveBeenCalled();
  });

  it('is bound in the container and refuses an anonymous choice', async () => {
    await expect(
      getInjection('IPresentationController').select(
        undefined,
        'solo-practice',
      ),
    ).rejects.toBeInstanceOf(UnauthenticatedError);
  });
});
