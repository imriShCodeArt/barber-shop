import { z } from "zod";

export const customerDetailsSchema = z.object({
  name: z.string().trim().min(2, "הזינו שם."),
  email: z.email("הזינו כתובת אימייל תקינה."),
  phone: z.string().trim().min(7, "הזינו מספר טלפון."),
  notes: z.string().trim().max(500).optional(),
});

export const waitlistDetailsSchema = z.object({
  name: z.string().trim().min(2, "הזינו שם."),
  phone: z.string().trim().min(7, "הזינו מספר טלפון."),
  notes: z.string().trim().max(500).optional(),
});

export type CustomerDetails = z.infer<typeof customerDetailsSchema>;
export type WaitlistDetails = z.infer<typeof waitlistDetailsSchema>;

export interface SlotChoice {
  startsAt: string;
  endsAt: string;
  label: string;
}

export interface BookingConfirmation {
  confirmationId: string;
  startsAt: string;
  endsAt: string;
  serviceName: string;
  employeeName: string;
  customerName: string;
  manageUrl: string;
  priceLabel: string;
  paymentLabel: string;
}

export type BookingSubmission =
  | { ok: true; confirmation: BookingConfirmation }
  | { ok: false; message: string };

export interface BookableService {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
}

export interface BookableAddon extends BookableService {}

export interface BookableEmployee {
  id: string;
  name: string;
  title: string | null;
  serviceIds: string[];
  availability: Array<{
    dayOfWeek: number;
    startMinute: number;
    endMinute: number;
  }>;
}

export interface BookingRequest {
  serviceId: string;
  employeeId: string;
  startsAt: string;
  addonIds: string[];
  payOnline: boolean;
  customer: CustomerDetails;
}

export type WaitlistResult = { ok: true; message: string } | { ok: false; message: string };
