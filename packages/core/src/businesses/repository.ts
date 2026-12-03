import type { BookingPolicy } from "../policies/booking-policy";
import type { Business } from "./types";

export interface BusinessPatch {
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  policy?: BookingPolicy;
}

export interface BusinessRepository {
  findById(id: string): Promise<Business | null>;
  findBySlug(slug: string): Promise<Business | null>;
  update(id: string, patch: BusinessPatch): Promise<Business>;
}
