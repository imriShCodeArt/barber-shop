import { z } from 'zod';

import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import type { ISignUpUseCase } from '@/src/application/use-cases/auth/sign-up.use-case';
import { InputParseError } from '@/src/entities/errors/common';
import type { Cookie } from '@/src/entities/models/cookie';

import {
  PASSWORD_LENGTH_ERROR,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './password-policy';

const inputSchema = z
  .object({
    email: z.string().trim().toLowerCase().pipe(z.email().max(320)),
    password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
    confirmPassword: z.string(),
  })
  .refine((input) => input.password === input.confirmPassword, {
    message: 'The passwords do not match',
    path: ['confirmPassword'],
  });

export type ISignUpController = ReturnType<typeof signUpController>;

/**
 * Returns the session cookie to set. Throws InputParseError, whose message
 * names the first problem, or EmailTakenError.
 */
export const signUpController =
  (
    instrumentationService: IInstrumentationService,
    signUpUseCase: ISignUpUseCase,
  ) =>
  async (input: {
    email?: unknown;
    password?: unknown;
    confirmPassword?: unknown;
  }): Promise<Cookie> =>
    instrumentationService.startSpan(
      { name: 'signUp Controller' },
      async () => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          const field = parsed.error.issues[0]?.path[0];
          const message =
            field === 'email'
              ? 'Enter a valid email address'
              : field === 'password'
                ? PASSWORD_LENGTH_ERROR
                : 'The passwords do not match';
          throw new InputParseError(message, { cause: parsed.error });
        }
        const { cookie } = await signUpUseCase(parsed.data);
        return cookie;
      },
    );
