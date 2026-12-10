import type {
  BookingOptions,
  IGetBookingOptionsUseCase,
} from '@barber-shop/core';

import type { IInstrumentationService } from '@/src/application/services/instrumentation.service.interface';

function presenter(options: BookingOptions) {
  return {
    businessName: options.business.name,
    timeZone: options.business.timeZone,
    currency: options.business.currency,
    firstDate: options.firstDate,
    lastDate: options.lastDate,
    services: options.services.map((service) => ({
      id: service.id,
      name: service.name,
      priceMinor: service.priceMinor,
      durationMinutes: service.durationMinutes,
      staffMembers: service.staffMembers,
    })),
  };
}

export type BookingOptionsView = ReturnType<typeof presenter>;

export type IGetBookingOptionsController = ReturnType<
  typeof getBookingOptionsController
>;

/** What the booking page offers. Throws BusinessNotSetUpError. */
export const getBookingOptionsController =
  (
    instrumentationService: IInstrumentationService,
    getBookingOptionsUseCase: IGetBookingOptionsUseCase,
  ) =>
  async (): Promise<BookingOptionsView> =>
    instrumentationService.startSpan(
      { name: 'getBookingOptions Controller' },
      async () => presenter(await getBookingOptionsUseCase()),
    );
