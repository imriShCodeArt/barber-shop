import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { presentationUseCase } from '@/src/application/use-cases/presentation/presentation.use-case';
import { presentationController } from '@/src/interface-adapters/controllers/presentation/presentation.controller';

export function createPresentationModule() {
  const presentationModule = createModule<DI_RETURN_TYPES>();

  presentationModule
    .bind('IPresentationUseCase')
    .toHigherOrderFunction(presentationUseCase, ['IPresentationRepository']);
  presentationModule
    .bind('IPresentationController')
    .toHigherOrderFunction(presentationController, [
      'IAuthenticationService',
      'IManageBusinessUseCase',
      'IPresentationUseCase',
    ]);

  return presentationModule;
}
