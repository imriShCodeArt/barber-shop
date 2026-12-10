import { createModule } from '@evyweb/ioctopus';

import type { DI_RETURN_TYPES } from '@/di/types';
import { CrashReporterService } from '@/src/infrastructure/services/crash-reporter.service';
import { MockCrashReporterService } from '@/src/infrastructure/services/crash-reporter.service.mock';
import { InstrumentationService } from '@/src/infrastructure/services/instrumentation.service';
import { MockInstrumentationService } from '@/src/infrastructure/services/instrumentation.service.mock';

export function createMonitoringModule() {
  const monitoringModule = createModule<DI_RETURN_TYPES>();

  if (process.env.NODE_ENV === 'test') {
    monitoringModule
      .bind('IInstrumentationService')
      .toClass(MockInstrumentationService);
    monitoringModule
      .bind('ICrashReporterService')
      .toClass(MockCrashReporterService);
  } else {
    monitoringModule
      .bind('IInstrumentationService')
      .toClass(InstrumentationService);
    monitoringModule
      .bind('ICrashReporterService')
      .toClass(CrashReporterService);
  }

  return monitoringModule;
}
