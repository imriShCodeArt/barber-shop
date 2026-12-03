import type { BookingPolicy } from "../policies/booking-policy";

export interface Business {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  policy: BookingPolicy;
}
