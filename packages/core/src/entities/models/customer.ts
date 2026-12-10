import { z } from 'zod';

export const customerContactSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    email: z.email().max(320).optional(),
    phone: z.string().trim().min(5).max(30).optional(),
  })
  .refine(
    (contact) => contact.email !== undefined || contact.phone !== undefined,
    {
      message: 'An email address or a phone number is required',
    },
  );

export type CustomerContact = z.infer<typeof customerContactSchema>;

export type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};
