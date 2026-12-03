import type { CreateCustomerInput, Customer } from "./types";

export interface CustomerPatch {
  name?: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
}

export interface CustomerRepository {
  listByBusiness(businessId: string): Promise<Customer[]>;
  findById(id: string): Promise<Customer | null>;
  findByEmail(businessId: string, email: string): Promise<Customer | null>;
  findByPhone(businessId: string, phone: string): Promise<Customer | null>;
  create(input: CreateCustomerInput): Promise<Customer>;
  update(id: string, patch: CustomerPatch): Promise<Customer>;
}
