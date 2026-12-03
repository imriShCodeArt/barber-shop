import type { Addon, SaveAddonInput } from "./types";

export interface AddonRepository {
  listByBusiness(businessId: string, options?: { includeInactive?: boolean }): Promise<Addon[]>;
  findById(id: string): Promise<Addon | null>;
  create(input: SaveAddonInput): Promise<Addon>;
  update(id: string, patch: Partial<Omit<SaveAddonInput, "businessId">>): Promise<Addon>;
}
