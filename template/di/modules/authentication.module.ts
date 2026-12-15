import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { setOwnerPasswordUseCase } from '@/src/application/use-cases/auth/set-owner-password.use-case';
import { signInUseCase } from '@/src/application/use-cases/auth/sign-in.use-case';
import { signOutUseCase } from '@/src/application/use-cases/auth/sign-out.use-case';
import { signUpUseCase } from '@/src/application/use-cases/auth/sign-up.use-case';
import { OwnerPasswordSetupRepository } from '@/src/infrastructure/repositories/owner-password-setup.repository';
import { MockOwnerPasswordSetupRepository } from '@/src/infrastructure/repositories/owner-password-setup.repository.mock';
import { PresentationRepository } from '@/src/infrastructure/repositories/presentation.repository';
import { MockPresentationRepository } from '@/src/infrastructure/repositories/presentation.repository.mock';
import { AuthenticationService } from '@/src/infrastructure/services/authentication.service';
import { MockAuthenticationService } from '@/src/infrastructure/services/authentication.service.mock';
import { SignInAttemptsService } from '@/src/infrastructure/services/sign-in-attempts.service';
import { MockSignInAttemptsService } from '@/src/infrastructure/services/sign-in-attempts.service.mock';
import { getAccountController } from '@/src/interface-adapters/controllers/auth/get-account.controller';
import { setOwnerPasswordController } from '@/src/interface-adapters/controllers/auth/set-owner-password.controller';
import { signInController } from '@/src/interface-adapters/controllers/auth/sign-in.controller';
import { signOutController } from '@/src/interface-adapters/controllers/auth/sign-out.controller';
import { signUpController } from '@/src/interface-adapters/controllers/auth/sign-up.controller';

export function createAuthenticationModule() {
  const authenticationModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    authenticationModule
      .bind('IAuthenticationService')
      .toClass(MockAuthenticationService);
    authenticationModule
      .bind('ISignInAttemptsService')
      .toClass(MockSignInAttemptsService);
    authenticationModule
      .bind('IOwnerPasswordSetupRepository')
      .toClass(MockOwnerPasswordSetupRepository);
    authenticationModule
      .bind('IPresentationRepository')
      .toClass(MockPresentationRepository);
  } else {
    authenticationModule
      .bind('IAuthenticationService')
      .toClass(AuthenticationService, ['Database']);
    authenticationModule
      .bind('ISignInAttemptsService')
      .toClass(SignInAttemptsService, ['Database']);
    authenticationModule
      .bind('IOwnerPasswordSetupRepository')
      .toClass(OwnerPasswordSetupRepository, ['Database']);
    authenticationModule
      .bind('IPresentationRepository')
      .toClass(PresentationRepository, ['Database']);
  }

  authenticationModule
    .bind('ISetOwnerPasswordUseCase')
    .toHigherOrderFunction(setOwnerPasswordUseCase, [
      'IOwnerPasswordSetupRepository',
      'IAuthenticationService',
      'IPresentationRepository',
    ]);
  authenticationModule
    .bind('ISignInUseCase')
    .toHigherOrderFunction(signInUseCase, [
      'IAccountsRepository',
      'IAuthenticationService',
      'ISignInAttemptsService',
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
    .bind('ISetOwnerPasswordController')
    .toHigherOrderFunction(setOwnerPasswordController, [
      'IInstrumentationService',
      'ISetOwnerPasswordUseCase',
    ]);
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
