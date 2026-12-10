import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import type { ISignOutUseCase } from '@/src/application/use-cases/auth/sign-out.use-case';
import type { Cookie } from '@/src/entities/models/cookie';

export type ISignOutController = ReturnType<typeof signOutController>;

/** Returns a cookie that clears the session cookie. Works with or without a session. */
export const signOutController =
  (
    instrumentationService: IInstrumentationService,
    signOutUseCase: ISignOutUseCase,
  ) =>
  async (token: string | undefined): Promise<Cookie> =>
    instrumentationService.startSpan(
      { name: 'signOut Controller' },
      async () => {
        const { blankCookie } = await signOutUseCase(token);
        return blankCookie;
      },
    );
