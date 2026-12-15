import type { IPresentationRepository } from '@/src/application/repositories/presentation.repository.interface';
import type { UiTemplateId } from '@/src/entities/models/presentation';

export type IPresentationUseCase = ReturnType<typeof presentationUseCase>;

export const presentationUseCase = (repository: IPresentationRepository) => ({
  get: () => repository.get(),
  select: (template: UiTemplateId) => repository.select(template),
  markChooseOnNextSignIn: () => repository.markChooseOnNextSignIn(),
});
