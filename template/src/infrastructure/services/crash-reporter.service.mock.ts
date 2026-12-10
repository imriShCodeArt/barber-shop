import type { ICrashReporterService } from '@/src/application/services/crash-reporter.service.interface';

/** Remembers the errors so that a test can look at them. */
export class MockCrashReporterService implements ICrashReporterService {
  reported: unknown[] = [];

  report(error: unknown): string {
    this.reported.push(error);
    return `report-${this.reported.length}`;
  }
}
