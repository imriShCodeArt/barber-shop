import type { ISignInAttemptsService } from '@/src/application/services/sign-in-attempts.service.interface';

export class MockSignInAttemptsService implements ISignInAttemptsService {
  private readonly counts = new Map<string, number>();

  async reserve(email: string): Promise<boolean> {
    const count = this.counts.get(email) ?? 0;
    if (count >= 8) return false;
    this.counts.set(email, count + 1);
    return true;
  }

  async clear(email: string): Promise<void> {
    this.counts.delete(email);
  }
}
