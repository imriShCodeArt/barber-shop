import type { MessageKind } from "../messages/types";

export function messageCopy(input: {
  kind: MessageKind;
  businessName: string;
  serviceName: string;
  employeeName: string;
  when: string;
  manageUrl: string;
}): { subject: string; body: string } {
  const detail = `${input.serviceName} אצל ${input.employeeName}, ${input.when}.`;
  if (input.kind === "CANCELLATION") {
    return {
      subject: `התור ב${input.businessName} בוטל`,
      body: `התור בוטל: ${detail} השעה חזרה ליומן.`,
    };
  }
  if (input.kind === "RESCHEDULE") {
    return {
      subject: `התור ב${input.businessName} עודכן`,
      body: `התור עבר למועד חדש: ${detail} לניהול: ${input.manageUrl}`,
    };
  }
  if (input.kind === "REMINDER") {
    return {
      subject: `תזכורת לתור ב${input.businessName}`,
      body: `תזכורת: ${detail} לביטול או שינוי: ${input.manageUrl}`,
    };
  }
  return {
    subject: `התור ב${input.businessName} נקבע`,
    body: `התור מאושר: ${detail} לביטול או שינוי: ${input.manageUrl}`,
  };
}
