/**
 * Records errors that nobody expected. The default implementation writes them
 * to the server log. An app that uses a monitoring product implements this
 * interface with it.
 */
export interface ICrashReporterService {
  /** Returns an id that support can use to find the report. */
  report(error: unknown): string;
}
