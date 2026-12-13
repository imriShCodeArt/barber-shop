import type { IOwnerPasswordSetupRepository } from '@/src/application/repositories/owner-password-setup.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';

export type ISetOwnerPasswordUseCase = ReturnType<
  typeof setOwnerPasswordUseCase
>;

export const setOwnerPasswordUseCase =
  (
    repository: IOwnerPasswordSetupRepository,
    authenticationService: Pick<IAuthenticationService, 'hashPassword'>,
  ) =>
  async (input: { token: string; password: string }): Promise<boolean> =>
    repository.claim(input.token, () =>
      authenticationService.hashPassword(input.password),
    );
