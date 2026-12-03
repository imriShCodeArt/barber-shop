import type { AppointmentAddon } from "../appointments/types";
import { blocksAvailability } from "../appointments/types";
import type { Addon } from "../addons/types";
import { DomainError } from "../errors";
import type { Repositories } from "../repositories";
import { getAvailableSlots, overlaps, type TimeSlot } from "./slots";
import {
  civilDateInZone,
  minuteOfDayInZone,
  parseCivilDate,
  weekday,
  zonedDayRange,
  type CivilDate,
} from "./time";

export interface QuotedSlot extends TimeSlot {
  occupiedUntil: Date;
}

export interface QuoteContext {
  slots: QuotedSlot[];
  durationMinutes: number;
  bufferMinutes: number;
  priceCents: number;
  addons: AppointmentAddon[];
}

function selectedAddons(catalog: Addon[], ids: string[]): AppointmentAddon[] {
  return ids.map((id) => {
    const addon = catalog.find((item) => item.id === id && item.active);
    if (!addon) throw new DomainError("ADDON_NOT_FOUND", "אחת התוספות לא זמינה.");
    return {
      id: addon.id,
      name: addon.name,
      durationMinutes: addon.durationMinutes,
      priceCents: addon.priceCents,
    };
  });
}

export async function quoteSlots(
  repos: Repositories,
  input: {
    businessId: string;
    employeeId: string;
    serviceId: string;
    date: CivilDate | string;
    addonIds?: string[];
    lockedAddons?: AppointmentAddon[];
    excludeAppointmentId?: string;
    ignoreNotice?: boolean;
    now?: Date;
  },
): Promise<QuoteContext> {
  const business = await repos.businesses.findById(input.businessId);
  if (!business) throw new DomainError("BUSINESS_NOT_FOUND", "המספרה לא נמצאה.");

  const service = await repos.services.findById(input.serviceId);
  if (!service || service.businessId !== business.id || !service.active) {
    throw new DomainError("SERVICE_NOT_FOUND", "השירות הזה לא זמין.");
  }

  const employee = await repos.employees.findById(input.employeeId);
  if (!employee || employee.businessId !== business.id || !employee.active) {
    throw new DomainError("EMPLOYEE_NOT_FOUND", "הספר הזה לא זמין.");
  }

  const serviceIds = await repos.employees.listServiceIds(employee.id);
  if (!serviceIds.includes(service.id)) {
    throw new DomainError("SERVICE_NOT_OFFERED", "הספר הזה לא מציע את השירות.");
  }

  const catalog = input.lockedAddons ? [] : await repos.addons.listByBusiness(business.id);
  const addons = input.lockedAddons ?? selectedAddons(catalog, input.addonIds ?? []);
  const durationMinutes = service.durationMinutes + addons.reduce((sum, addon) => sum + addon.durationMinutes, 0);
  const bufferMinutes = business.policy.bufferMinutes;
  const priceCents = service.priceCents + addons.reduce((sum, addon) => sum + addon.priceCents, 0);
  const date = typeof input.date === "string" ? parseCivilDate(input.date) : input.date;
  const range = zonedDayRange(date, business.timezone);
  const windows = await repos.availability.listForEmployee(employee.id);
  const [appointments, timeOff] = await Promise.all([
    repos.appointments.listOverlapping(employee.id, range.from, range.to, {
      excludeId: input.excludeAppointmentId,
    }),
    repos.timeOff.listForEmployee(employee.id),
  ]);
  const busy: TimeSlot[] = [
    ...appointments
      .filter((appointment) => blocksAvailability(appointment.status))
      .map((appointment) => ({ startsAt: appointment.startsAt, endsAt: appointment.endsAt })),
    ...timeOff.map((item) => ({ startsAt: item.startsAt, endsAt: item.endsAt })),
  ];
  const now = input.now ?? new Date();
  const open = getAvailableSlots({
    date,
    timeZone: business.timezone,
    durationMinutes: durationMinutes + bufferMinutes,
    intervalMinutes: business.policy.slotIntervalMinutes,
    windows,
    busy,
    now: input.ignoreNotice ? range.from : now,
    minimumNoticeMinutes: input.ignoreNotice ? 0 : business.policy.minimumNoticeMinutes,
  });

  return {
    durationMinutes,
    bufferMinutes,
    priceCents,
    addons,
    slots: open.map((slot) => ({
      startsAt: slot.startsAt,
      endsAt: new Date(slot.startsAt.getTime() + durationMinutes * 60_000),
      occupiedUntil: slot.endsAt,
    })),
  };
}

export function assertFitsWindow(input: {
  startsAt: Date;
  occupancyMinutes: number;
  timeZone: string;
  windows: Array<{ dayOfWeek: number; startMinute: number; endMinute: number }>;
}): void {
  const startMinute = minuteOfDayInZone(input.startsAt, input.timeZone);
  const endMinute = startMinute + input.occupancyMinutes;
  const day = weekday(civilDateInZone(input.startsAt, input.timeZone));
  const fits = input.windows.some(
    (window) => window.dayOfWeek === day && startMinute >= window.startMinute && endMinute <= window.endMinute,
  );
  if (!fits) throw new DomainError("OUTSIDE_HOURS", "השעה הזו מחוץ למשמרת.");
}

export function assertNoOverlap(slot: TimeSlot, busy: TimeSlot[]): void {
  if (busy.some((item) => overlaps(slot, item))) {
    throw new DomainError("SLOT_TAKEN", "השעה הזו נתפסה הרגע.");
  }
}
