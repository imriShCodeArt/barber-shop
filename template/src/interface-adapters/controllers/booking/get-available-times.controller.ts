import type { IGetAvailableTimesUseCase } from '@barber-shop/core';
import { z } from 'zod';

import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';
import { InputParseError } from '@/src/entities/errors/common';

const inputSchema = z.object({
  serviceId: z.string(),
  staffMemberId: z.string(),
  date: z.string(),
});

export type IGetAvailableTimesController = ReturnType<
  typeof getAvailableTimesController
>;

/**
 * The free start times on one date, as ISO 8601 instants in order.
 * Throws InputParseError or NotBookableError.
 */
export const getAvailableTimesController =
  (
    instrumentationService: IInstrumentationService,
    getAvailableTimesUseCase: IGetAvailableTimesUseCase,
  ) =>
  async (input: {
    serviceId?: unknown;
    staffMemberId?: unknown;
    date?: unknown;
  }): Promise<string[]> =>
    instrumentationService.startSpan(
      { name: 'getAvailableTimes Controller' },
      async () => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          throw new InputParseError('Invalid availability request', {
            cause: parsed.error,
          });
        }
        // The use case checks the ids and the date itself.
        const times = await getAvailableTimesUseCase(parsed.data);
        return times.map((time) => time.toISOString());
      },
    );
