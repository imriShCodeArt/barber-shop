import type {
  IInstrumentationService,
  SpanOptions,
} from '@/src/application/services/instrumentation.service.interface';

/** Measures nothing. Replace it to send timings to a monitoring product. */
export class InstrumentationService implements IInstrumentationService {
  startSpan<T>(_options: SpanOptions, callback: () => T): T {
    return callback();
  }
}
