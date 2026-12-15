import type { IPresentationRepository } from '@/src/application/repositories/presentation.repository.interface';
import type { PresentationRecord } from '@/src/entities/models/presentation';

const original: PresentationRecord = {
  template: null,
  chooseOnNextSignIn: false,
};

export class MockPresentationRepository implements IPresentationRepository {
  async get(): Promise<PresentationRecord> {
    return original;
  }

  async select(): Promise<void> {}

  async markChooseOnNextSignIn(): Promise<void> {}
}
