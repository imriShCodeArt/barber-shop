import type { Service } from "./types";

export interface SaveServiceInput {
  businessId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceCents: number;
  active: boolean;
}

export interface ServiceRepository {
  listByBusiness(businessId: string, options?: { includeInactive?: boolean }): Promise<Service[]>;
  findById(id: string): Promise<Service | null>;
  create(input: SaveServiceInput): Promise<Service>;
  update(id: string, patch: Partial<Omit<SaveServiceInput, "businessId">>): Promise<Service>;
}
