import { z } from 'zod';

export const businessSchema = z.object({
  name: z.string().min(1),
  /** IANA name, such as Europe/London. */
  timeZone: z.string().min(1),
  /** ISO 4217 code, such as GBP. */
  currency: z.string().length(3),
  /** The step between offered start times. */
  slotIntervalMinutes: z.number().int().positive(),
  /** How many days ahead customers can book. */
  bookingWindowDays: z.number().int().nonnegative(),
});

export type Business = z.infer<typeof businessSchema>;
