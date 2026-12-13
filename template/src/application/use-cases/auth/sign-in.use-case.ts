import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import type { ISignInAttemptsService } from '@/src/application/services/sign-in-attempts.service.interface';
import {
  AuthenticationError,
  SignInLimitError,
} from '@/src/entities/errors/auth';
import type { Cookie } from '@/src/entities/models/cookie';
import type { Session } from '@/src/entities/models/session';

export type ISignInUseCase = ReturnType<typeof signInUseCase>;

export const signInUseCase =
  (
    accountsRepository: IAccountsRepository,
    authenticationService: IAuthenticationService,
    attempts: ISignInAttemptsService,
  ) =>
  async (input: {
    email: string;
    password: string;
  }): Promise<{ session: Session; cookie: Cookie }> => {
    const email = input.email.trim().toLowerCase();
    if (!(await attempts.reserve(email))) {
      throw new SignInLimitError();
    }

    const account = await accountsRepository.getAccountByEmail(email);
    if (!account) {
      // Spend the time a password check takes, so that the response time
      // does not show whether the email has an account.
      await authenticationService.hashPassword(input.password);
      throw new AuthenticationError();
    }
    if (
      !(await authenticationService.verifyPassword(
        input.password,
        account.passwordHash,
      ))
    ) {
      throw new AuthenticationError();
    }
    await attempts.clear(email);
    return authenticationService.createSession(account);
  };
