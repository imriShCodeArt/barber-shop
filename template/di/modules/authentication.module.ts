import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { signInUseCase } from '@/src/application/use-cases/auth/sign-in.use-case';
import { signOutUseCase } from '@/src/application/use-cases/auth/sign-out.use-case';
import { signUpUseCase } from '@/src/application/use-cases/auth/sign-up.use-case';
import { AuthenticationService } from '@/src/infrastructure/services/authentication.service';
import { MockAuthenticationService } from '@/src/infrastructure/services/authentication.service.mock';
import { getAccountController } from '@/src/interface-adapters/controllers/auth/get-account.controller';
import { signInController } from '@/src/interface-adapters/controllers/auth/sign-in.controller';
import { signOutController } from '@/src/interface-adapters/controllers/auth/sign-out.controller';
import { signUpController } from '@/src/interface-adapters/controllers/auth/sign-up.controller';

export function createAuthenticationModule() {
  const authenticationModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    authenticationModule
      .bind('IAuthenticationService')
      .toClass(MockAuthenticationService);
  } else {
    authenticationModule
      .bind('IAuthenticationService')
      .toClass(AuthenticationService, ['Database']);
  }

  authenticationModule
    .bind('ISignInUseCase')
    .toHigherOrderFunction(signInUseCase, [
      'IAccountsRepository',
      'IAuthenticationService',
    ]);
  authenticationModule
    .bind('ISignUpUseCase')
    .toHigherOrderFunction(signUpUseCase, [
      'IAccountsRepository',
      'IAuthenticationService',
    ]);
  authenticationModule
    .bind('ISignOutUseCase')
    .toHigherOrderFunction(signOutUseCase, ['IAuthenticationService']);

  authenticationModule
    .bind('ISignInController')
    .toHigherOrderFunction(signInController, [
      'IInstrumentationService',
      'ISignInUseCase',
    ]);
  authenticationModule
    .bind('ISignUpController')
    .toHigherOrderFunction(signUpController, [
      'IInstrumentationService',
      'ISignUpUseCase',
    ]);
  authenticationModule
    .bind('ISignOutController')
    .toHigherOrderFunction(signOutController, [
      'IInstrumentationService',
      'ISignOutUseCase',
    ]);
  authenticationModule
    .bind('IGetAccountController')
    .toHigherOrderFunction(getAccountController, [
      'IInstrumentationService',
      'IAuthenticationService',
    ]);

  return authenticationModule;
}
