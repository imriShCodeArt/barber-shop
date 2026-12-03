import type { CreatePaymentInput, Payment, PaymentPatch } from "./types";

export interface PaymentRepository {
  listByBusiness(businessId: string): Promise<Payment[]>;
  listByAppointment(appointmentId: string): Promise<Payment[]>;
  findById(id: string): Promise<Payment | null>;
  create(input: CreatePaymentInput): Promise<Payment>;
  update(id: string, patch: PaymentPatch): Promise<Payment>;
}
