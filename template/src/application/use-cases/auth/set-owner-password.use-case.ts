import type { IOwnerPasswordSetupRepository } from '@/src/application/repositories/owner-password-setup.repository.interface';
import type { IPresentationRepository } from '@/src/application/repositories/presentation.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';

export type ISetOwnerPasswordUseCase = ReturnType<
  typeof setOwnerPasswordUseCase
>;

export const setOwnerPasswordUseCase =
  (
    repository: IOwnerPasswordSetupRepository,
    authenticationService: Pick<IAuthenticationService, 'hashPassword'>,
    presentation: Pick<IPresentationRepository, 'markChooseOnNextSignIn'>,
  ) =>
  async (input: { token: string; password: string }): Promise<boolean> => {
    const claimed = await repository.claim(input.token, () =>
      authenticationService.hashPassword(input.password),
    );
    if (claimed) await presentation.markChooseOnNextSignIn();
    return claimed;
  };
