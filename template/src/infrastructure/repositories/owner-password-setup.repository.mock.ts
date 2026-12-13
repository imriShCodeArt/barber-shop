import type { IOwnerPasswordSetupRepository } from '@/src/application/repositories/owner-password-setup.repository.interface';

export class MockOwnerPasswordSetupRepository implements IOwnerPasswordSetupRepository {
  async claim(): Promise<boolean> {
    return false;
  }
}
