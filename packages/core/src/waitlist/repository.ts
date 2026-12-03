import type { CreateWaitlistInput, WaitlistEntry, WaitlistStatus } from "./types";

export interface WaitlistRepository {
  listByBusiness(businessId: string): Promise<WaitlistEntry[]>;
  findById(id: string): Promise<WaitlistEntry | null>;
  create(input: CreateWaitlistInput): Promise<WaitlistEntry>;
  update(id: string, patch: { status: WaitlistStatus }): Promise<WaitlistEntry>;
}
