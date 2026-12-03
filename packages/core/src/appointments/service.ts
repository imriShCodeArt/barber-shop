import { DomainError } from "../errors";
import { overlaps, type TimeSlot } from "../scheduling/slots";

export function assertDuration(durationMinutes: number, slot: TimeSlot): void {
  const actualMinutes = (slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000;
  if (actualMinutes !== durationMinutes) {
    throw new DomainError(
      "DURATION_MISMATCH",
      "השעה שנבחרה לא תואמת את אורך השירות.",
    );
  }
}

export function assertSlotOpen(slot: TimeSlot, busy: TimeSlot[]): void {
  if (busy.some((item) => overlaps(slot, item))) {
    throw new DomainError("SLOT_TAKEN", "השעה הזו נתפסה הרגע.");
  }
}
