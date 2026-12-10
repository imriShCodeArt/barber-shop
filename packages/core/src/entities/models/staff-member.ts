import { z } from 'zod';

export const staffMemberSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1),
  active: z.boolean(),
  /** Whether customers can book this person. */
  bookable: z.boolean(),
});

export type StaffMember = z.infer<typeof staffMemberSchema>;

/** States that a staff member performs a service. */
export type ServiceAssignment = { staffMemberId: string; serviceId: string };

/** A stretch of a staff member's weekly working time, in the business's local time. */
export const workingHoursSchema = z
  .object({
    staffMemberId: z.uuid(),
    /** ISO weekday: Monday is 1, Sunday is 7. */
    weekday: z.number().int().min(1).max(7),
    /** Minutes since local midnight. */
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
  })
  .refine((hours) => hours.startMinute < hours.endMinute, {
    message: 'Working hours must end after they start',
  });

export type WorkingHours = z.infer<typeof workingHoursSchema>;
