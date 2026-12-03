export interface BookingPolicy {
  minimumNoticeMinutes: number;
  cancellationNoticeMinutes: number;
  slotIntervalMinutes: number;
  maxAdvanceDays: number;
  bufferMinutes: number;
  reminderLeadMinutes: number;
}

export const defaultBookingPolicy: BookingPolicy = {
  minimumNoticeMinutes: 60,
  cancellationNoticeMinutes: 120,
  slotIntervalMinutes: 15,
  maxAdvanceDays: 45,
  bufferMinutes: 10,
  reminderLeadMinutes: 24 * 60,
};

export function canCancelAppointment(input: {
  startsAt: Date;
  now: Date;
  policy: BookingPolicy;
}): { allowed: boolean; reason?: string } {
  const remainingMs = input.startsAt.getTime() - input.now.getTime();
  const requiredMs = input.policy.cancellationNoticeMinutes * 60_000;

  if (remainingMs < requiredMs) {
    return {
      allowed: false,
      reason: `ביטול דורש הודעה של ${input.policy.cancellationNoticeMinutes} דקות מראש.`,
    };
  }

  return { allowed: true };
}
