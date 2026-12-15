import {
  AccessDeniedError,
  type IManageBusinessUseCase,
} from '@clearweb/rails';

import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import type { IPresentationUseCase } from '@/src/application/use-cases/presentation/presentation.use-case';
import { UnauthenticatedError } from '@/src/entities/errors/auth';
import { InputParseError } from '@/src/entities/errors/common';
import { isUiTemplateId } from '@/src/entities/models/presentation';

export type IPresentationController = ReturnType<typeof presentationController>;

export function presentationController(
  authenticationService: Pick<IAuthenticationService, 'validateSession'>,
  business: Pick<IManageBusinessUseCase, 'get'>,
  presentation: IPresentationUseCase,
) {
  type Token = string | undefined;

  async function requireOwner(token: Token): Promise<void> {
    if (!token) throw new UnauthenticatedError();
    const { account } = await authenticationService.validateSession(token);
    const config = await business.get(account.id);
    if (config.role !== 'owner') throw new AccessDeniedError();
  }

  return {
    /** The layout applied to the public website and staff workspace. */
    async current() {
      return (await presentation.get()).template;
    },

    /** True only for an owner who has not chosen a layout since activation. */
    async shouldPromptOwner(token: Token): Promise<boolean> {
      try {
        await requireOwner(token);
      } catch (error) {
        if (
          error instanceof UnauthenticatedError ||
          error instanceof AccessDeniedError
        ) {
          return false;
        }
        throw error;
      }
      return (await presentation.get()).chooseOnNextSignIn;
    },

    async select(token: Token, input: unknown): Promise<void> {
      await requireOwner(token);
      if (!isUiTemplateId(input)) {
        throw new InputParseError(
          'Choose Solo Practice, Team Studio or Front Desk.',
        );
      }
      await presentation.select(input);
    },
  };
}
