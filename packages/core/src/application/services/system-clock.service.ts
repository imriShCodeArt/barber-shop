import type { IClockService } from './clock.service.interface.js';

export class SystemClockService implements IClockService {
  now(): Date {
    return new Date();
  }
}
