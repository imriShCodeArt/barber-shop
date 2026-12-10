import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

export type IGetAccountController = ReturnType<typeof getAccountController>;

/** The signed-in account, as a page shows it. Throws UnauthenticatedError. */
export const getAccountController =
  (
    instrumentationService: IInstrumentationService,
    authenticationService: IAuthenticationService,
  ) =>
  async (token: string | undefined): Promise<{ email: string }> =>
    instrumentationService.startSpan(
      { name: 'getAccount Controller' },
      async () => {
        if (!token) {
          throw new UnauthenticatedError();
        }
        const { account } = await authenticationService.validateSession(token);
        return { email: account.email };
      },
    );
