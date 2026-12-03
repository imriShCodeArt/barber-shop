export interface Customer {
  id: string;
  businessId: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface CreateCustomerInput {
  businessId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
}
