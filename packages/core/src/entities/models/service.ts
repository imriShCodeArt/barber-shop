import { z } from 'zod';

export const serviceSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  /** Price in the smallest unit of the business's currency. */
  priceMinor: z.number().int().nonnegative(),
  durationMinutes: z.number().int().positive(),
  /** Whether customers can book it now. */
  offered: z.boolean(),
});

export type Service = z.infer<typeof serviceSchema>;
