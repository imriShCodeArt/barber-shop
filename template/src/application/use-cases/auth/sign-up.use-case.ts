import type { IAccountsRepository } from '@/src/application/repositories/accounts.repository.interface';
import type { IAuthenticationService } from '@/src/application/services/authentication.service.interface';
import { EmailTakenError } from '@/src/entities/errors/auth';
import type { Account } from '@/src/entities/models/account';
import type { Cookie } from '@/src/entities/models/cookie';
import type { Session } from '@/src/entities/models/session';

export type ISignUpUseCase = ReturnType<typeof signUpUseCase>;

/**
 * Creates an account and signs it in. A new account has no access to the
 * business's data until it is linked to a staff member or a customer.
 */
export const signUpUseCase =
  (
    accountsRepository: IAccountsRepository,
    authenticationService: IAuthenticationService,
  ) =>
  async (input: {
    email: string;
    password: string;
  }): Promise<{ account: Account; session: Session; cookie: Cookie }> => {
    const email = input.email.trim().toLowerCase();
    if (await accountsRepository.getAccountByEmail(email)) {
      throw new EmailTakenError();
    }

    const account = await accountsRepository.createAccount({
      id: crypto.randomUUID(),
      email,
      passwordHash: await authenticationService.hashPassword(input.password),
      createdAt: new Date(),
    });
    const { session, cookie } =
      await authenticationService.createSession(account);
    return { account, session, cookie };
  };
