import type {
  IInstrumentationService,
  SpanOptions,
} from '@/src/application/services/instrumentation.service.interface';

export class MockInstrumentationService implements IInstrumentationService {
  startSpan<T>(_options: SpanOptions, callback: () => T): T {
    return callback();
  }
}
