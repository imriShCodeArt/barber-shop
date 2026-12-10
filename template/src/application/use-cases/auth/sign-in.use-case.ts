import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import { AuthenticationError } from '@/src/entities/errors/auth';
import type { Cookie } from '@/src/entities/models/cookie';
import type { Session } from '@/src/entities/models/session';

export type ISignInUseCase = ReturnType<typeof signInUseCase>;

export const signInUseCase =
  (
    accountsRepository: IAccountsRepository,
    authenticationService: IAuthenticationService,
  ) =>
  async (input: {
    email: string;
    password: string;
  }): Promise<{ session: Session; cookie: Cookie }> => {
    const account = await accountsRepository.getAccountByEmail(
      input.email.trim().toLowerCase(),
    );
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
    return authenticationService.createSession(account);
  };
