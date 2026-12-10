import { z } from 'zod';

import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import type { ISignInUseCase } from '@/src/application/use-cases/auth/sign-in.use-case';
import { InputParseError } from '@/src/entities/errors/common';
import type { Cookie } from '@/src/entities/models/cookie';

const inputSchema = z.object({
  email: z.string().trim().min(1).max(320),
  password: z.string().min(1).max(128),
});

export type ISignInController = ReturnType<typeof signInController>;

/** Returns the session cookie to set. Throws InputParseError or AuthenticationError. */
export const signInController =
  (
    instrumentationService: IInstrumentationService,
    signInUseCase: ISignInUseCase,
  ) =>
  async (input: { email?: unknown; password?: unknown }): Promise<Cookie> =>
    instrumentationService.startSpan(
      { name: 'signIn Controller' },
      async () => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          throw new InputParseError('Invalid sign-in details', {
            cause: parsed.error,
          });
        }
        const { cookie } = await signInUseCase(parsed.data);
        return cookie;
      },
    );
