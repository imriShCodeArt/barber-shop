export type SpanOptions = {
  name: string;
  op?: string;
  attributes?: Record<string, string | number | boolean>;
};

/**
 * Measures how long operations take. The default implementation measures
 * nothing. An app that uses a monitoring product implements this interface
 * with it.
 */
export interface IInstrumentationService {
  startSpan<T>(options: SpanOptions, callback: () => T): T;
}
