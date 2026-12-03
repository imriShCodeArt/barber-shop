export type MessageKind = "CONFIRMATION" | "REMINDER" | "CANCELLATION" | "RESCHEDULE";
export type MessageStatus = "LOGGED" | "SENT" | "FAILED";

export interface OutboundMessage {
  id: string;
  businessId: string;
  appointmentId: string;
  kind: MessageKind;
  status: MessageStatus;
  recipient: string;
  subject: string;
  body: string;
  createdAt: Date;
}

export interface CreateMessageInput {
  businessId: string;
  appointmentId: string;
  kind: MessageKind;
  status: MessageStatus;
  recipient: string;
  subject: string;
  body: string;
}

export interface OutboundDraft {
  to: string;
  subject: string;
  body: string;
}

export interface MessageDelivery {
  send(draft: OutboundDraft): Promise<MessageStatus>;
}
