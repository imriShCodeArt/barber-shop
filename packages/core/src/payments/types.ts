export type PaymentMethod = "ONLINE" | "CASH" | "TERMINAL" | "OTHER";
export type PaymentStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface Payment {
  id: string;
  businessId: string;
  appointmentId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCents: number;
  refundedCents: number;
  note: string | null;
  createdAt: Date;
}

export interface CreatePaymentInput {
  businessId: string;
  appointmentId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCents: number;
  refundedCents?: number;
  note?: string | null;
}

export interface PaymentPatch {
  method?: PaymentMethod;
  status?: PaymentStatus;
  amountCents?: number;
  refundedCents?: number;
  note?: string | null;
}
