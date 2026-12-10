import type { ICrashReporterService } from '@/src/application/services/crash-reporter.service.interface';

/** Writes the error to the server log. Replace it to send errors to a monitoring product. */
export class CrashReporterService implements ICrashReporterService {
  report(error: unknown): string {
    const id = crypto.randomUUID();
    console.error(`[error ${id}]`, error);
    return id;
  }
}
