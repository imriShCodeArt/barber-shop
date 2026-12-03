export type WaitlistStatus = "OPEN" | "CLOSED";

export interface WaitlistEntry {
  id: string;
  businessId: string;
  customerId: string;
  serviceId: string;
  employeeId: string | null;
  notes: string | null;
  status: WaitlistStatus;
  createdAt: Date;
}

export interface CreateWaitlistInput {
  businessId: string;
  customerId: string;
  serviceId: string;
  employeeId?: string | null;
  notes?: string | null;
  status?: WaitlistStatus;
}
