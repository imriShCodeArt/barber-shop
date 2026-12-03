import type { AppointmentStatus, BookingChannel, MessageStatus, PaymentMethod, PaymentStatus } from "@barbershop/core";

export const statusLabels: Record<AppointmentStatus, string> = {
  PENDING: "ממתין",
  CONFIRMED: "מאושר",
  CHECKED_IN: "הגיע",
  IN_SERVICE: "בטיפול",
  COMPLETED: "הושלם",
  CANCELLED: "בוטל",
  NO_SHOW: "לא הגיע",
};

export const channelLabels: Record<BookingChannel, string> = {
  ONLINE: "אתר",
  PHONE: "טלפון",
  WHATSAPP: "וואטסאפ",
  WALK_IN: "מזדמן",
};

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  PENDING: "ממתין לתשלום",
  PAID: "שולם",
  FAILED: "חיוב נכשל",
  REFUNDED: "הוחזר",
};

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  ONLINE: "אתר",
  CASH: "מזומן",
  TERMINAL: "מסוף",
  OTHER: "אחר",
};

export const messageStatusLabels: Record<MessageStatus, string> = {
  LOGGED: "נרשם בדלפק",
  SENT: "נשלח",
  FAILED: "שליחה נכשלה",
};

export const roleLabels = {
  OWNER: "בעלים",
  ADMIN: "מנהל",
  STAFF: "צוות",
} as const;

export const dayNames = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

export function formatMinute(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export function parseMinute(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match?.[1] || !match[2]) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export function percent(value: number | null): string {
  if (value === null) return "—";
  return `${Math.round(value * 1000) / 10}%`;
}
