import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import type { Cookie } from '@/src/entities/models/cookie';

export type ISignOutUseCase = ReturnType<typeof signOutUseCase>;

export const signOutUseCase =
  (authenticationService: IAuthenticationService) =>
  async (token: string | undefined): Promise<{ blankCookie: Cookie }> =>
    authenticationService.invalidateSession(token);
