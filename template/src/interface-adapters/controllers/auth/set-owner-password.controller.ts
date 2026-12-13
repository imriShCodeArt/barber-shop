import { z } from 'zod';

import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import type { ISetOwnerPasswordUseCase } from '@/src/application/use-cases/auth/set-owner-password.use-case';

import {
  PASSWORD_LENGTH_ERROR,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './password-policy';

const invalidLink =
  'This setup link is invalid, expired or already used. Ask the operator for a new link.';
const tokenSchema = z
  .string()
  .length(43)
  .regex(/^[A-Za-z0-9_-]+$/);
const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH)
  .max(PASSWORD_MAX_LENGTH);

export type ISetOwnerPasswordController = ReturnType<
  typeof setOwnerPasswordController
>;

/** Returns a safe form message on rejection, or undefined on success. */
export const setOwnerPasswordController =
  (
    instrumentationService: IInstrumentationService,
    setOwnerPasswordUseCase: ISetOwnerPasswordUseCase,
  ) =>
  async (input: {
    token: unknown;
    password: unknown;
    confirmPassword: unknown;
  }): Promise<string | undefined> =>
    instrumentationService.startSpan(
      { name: 'setOwnerPassword Controller' },
      async () => {
        const token = tokenSchema.safeParse(input.token);
        if (!token.success) return invalidLink;
        const password = passwordSchema.safeParse(input.password);
        if (!password.success) return `${PASSWORD_LENGTH_ERROR}.`;
        if (input.confirmPassword !== password.data)
          return 'The passwords do not match.';

        const claimed = await setOwnerPasswordUseCase({
          token: token.data,
          password: password.data,
        });
        return claimed ? undefined : invalidLink;
      },
    );
