import type { CreateMessageInput, OutboundMessage } from "./types";

export interface MessageRepository {
  listByBusiness(businessId: string): Promise<OutboundMessage[]>;
  listByAppointment(appointmentId: string): Promise<OutboundMessage[]>;
  create(input: CreateMessageInput): Promise<OutboundMessage>;
}
