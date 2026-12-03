"use server";

import { hasPermission, type Permission } from "@barbershop/auth";
import {
  DomainError,
  parseCivilDate,
  zonedCivilTimeToUtc,
  type AppointmentStatus,
  type BookingChannel,
  type BookingPolicy,
  type PaymentMethod,
} from "@barbershop/core";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { businessProfile } from "@/config/business";
import { getDesk } from "./desk";
import { parseMinute } from "./labels";
import { requestOrigin } from "./origin";
import { getSession } from "./session";

async function gate(permission: Permission): Promise<void> {
  const session = await getSession();
  if (!session || session.businessId !== businessProfile.id) redirect("/login");
  if (!hasPermission(session.role, permission)) redirect("/admin?denied=1");
}

function bounce(path: string, error: unknown): never {
  if (error instanceof DomainError) redirect(`${path}?error=${encodeURIComponent(error.message)}`);
  throw error;
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function cents(value: string): number {
  const amount = Number(value.replace(",", "."));
  if (!Number.isFinite(amount)) return -1;
  return Math.round(amount * 100);
}

function refresh(paths: string[]): void {
  for (const path of paths) revalidatePath(path);
}

export async function setAppointmentStatus(formData: FormData): Promise<void> {
  await gate("appointments:write");
  const id = text(formData, "id");
  const status = text(formData, "status") as AppointmentStatus;
  const path = `/admin/appointments/${id}`;
  try {
    await getDesk().setStatus({
      businessId: businessProfile.id,
      appointmentId: id,
      status,
      origin: await requestOrigin(),
    });
  } catch (error) {
    bounce(path, error);
  }
  refresh(["/admin", path]);
  redirect(path);
}

export async function markAppointmentLate(formData: FormData): Promise<void> {
  await gate("appointments:write");
  const id = text(formData, "id");
  const path = `/admin/appointments/${id}`;
  try {
    await getDesk().markLate({ businessId: businessProfile.id, appointmentId: id });
  } catch (error) {
    bounce(path, error);
  }
  refresh(["/admin", path]);
  redirect(path);
}

export async function rescheduleAppointment(formData: FormData): Promise<void> {
  await gate("appointments:write");
  const id = text(formData, "id");
  const path = `/admin/appointments/${id}`;
  try {
    await getDesk().reschedule({
      businessId: businessProfile.id,
      appointmentId: id,
      employeeId: text(formData, "employeeId") || undefined,
      startsAt: new Date(text(formData, "startsAt")),
      origin: await requestOrigin(),
    });
  } catch (error) {
    bounce(path, error);
  }
  refresh(["/admin", "/admin/calendar", path]);
  redirect(path);
}

export async function recordAppointmentPayment(formData: FormData): Promise<void> {
  await gate("appointments:write");
  const id = text(formData, "id");
  const path = `/admin/appointments/${id}`;
  const amount = cents(text(formData, "amount"));
  try {
    await getDesk().recordPayment({
      businessId: businessProfile.id,
      appointmentId: id,
      method: text(formData, "method") as PaymentMethod,
      amountCents: amount,
      note: text(formData, "note") || null,
    });
  } catch (error) {
    bounce(path, error);
  }
  refresh(["/admin", "/admin/analytics", path]);
  redirect(path);
}

export async function refundAppointmentPayment(formData: FormData): Promise<void> {
  await gate("payments:refund");
  const id = text(formData, "appointmentId");
  const path = `/admin/appointments/${id}`;
  const amount = text(formData, "amount");
  try {
    await getDesk().refundPayment({
      businessId: businessProfile.id,
      paymentId: text(formData, "paymentId"),
      amountCents: amount ? cents(amount) : undefined,
    });
  } catch (error) {
    bounce(path, error);
  }
  refresh(["/admin/analytics", path]);
  redirect(path);
}

export async function createManualBooking(formData: FormData): Promise<void> {
  await gate("appointments:write");
  const path = "/admin/appointments";
  try {
    const date = parseCivilDate(text(formData, "date"));
    const minute = parseMinute(text(formData, "time"));
    if (minute === null) throw new DomainError("INVALID_DATE", "שעה לא תקינה.");
    const arrived = formData.get("arrived") === "on";
    const channel = text(formData, "channel") as BookingChannel;
    const result = await getDesk().bookManual({
      businessId: businessProfile.id,
      employeeId: text(formData, "employeeId"),
      serviceId: text(formData, "serviceId"),
      startsAt: zonedCivilTimeToUtc(date, minute, businessProfile.timezone),
      channel,
      status: arrived ? "CHECKED_IN" : "CONFIRMED",
      customer: {
        name: text(formData, "name"),
        phone: text(formData, "phone"),
        email: text(formData, "email") || null,
        notes: text(formData, "notes") || null,
      },
      origin: await requestOrigin(),
    });
    refresh(["/admin", "/admin/calendar", "/admin/customers", path]);
    redirect(`/admin/appointments/${result.appointmentId}`);
  } catch (error) {
    bounce(path, error);
  }
}

export async function closeWaitlistEntry(formData: FormData): Promise<void> {
  await gate("appointments:write");
  try {
    await getDesk().closeWaitlist({ businessId: businessProfile.id, entryId: text(formData, "id") });
  } catch (error) {
    bounce("/admin/waitlist", error);
  }
  refresh(["/admin/waitlist"]);
  redirect("/admin/waitlist");
}

export async function saveServiceAction(formData: FormData): Promise<void> {
  await gate("services:write");
  const id = text(formData, "id");
  try {
    await getDesk().saveService({
      id: id || undefined,
      businessId: businessProfile.id,
      name: text(formData, "name"),
      description: text(formData, "description") || null,
      durationMinutes: Number(text(formData, "duration")),
      priceCents: cents(text(formData, "price")),
      active: formData.get("active") === "on",
    });
  } catch (error) {
    bounce("/admin/services", error);
  }
  refresh(["/admin/services", "/services", "/book"]);
  redirect("/admin/services");
}

export async function saveAddonAction(formData: FormData): Promise<void> {
  await gate("services:write");
  const id = text(formData, "id");
  try {
    await getDesk().saveAddon({
      id: id || undefined,
      businessId: businessProfile.id,
      name: text(formData, "name"),
      description: text(formData, "description") || null,
      durationMinutes: Number(text(formData, "duration")),
      priceCents: cents(text(formData, "price")),
      active: formData.get("active") === "on",
    });
  } catch (error) {
    bounce("/admin/services", error);
  }
  refresh(["/admin/services", "/services", "/book"]);
  redirect("/admin/services");
}

export async function saveEmployeeAction(formData: FormData): Promise<void> {
  await gate("employees:write");
  const id = text(formData, "id");
  try {
    const saved = await getDesk().saveEmployee({
      id: id || undefined,
      businessId: businessProfile.id,
      name: text(formData, "name"),
      title: text(formData, "title") || null,
      bio: text(formData, "bio") || null,
      active: formData.get("active") === "on",
      serviceIds: formData.getAll("serviceId").map(String),
    });
    refresh(["/admin/employees", "/book"]);
    redirect(`/admin/employees/${saved.id}`);
  } catch (error) {
    bounce(id ? `/admin/employees/${id}` : "/admin/employees", error);
  }
}

export async function saveHoursAction(formData: FormData): Promise<void> {
  await gate("employees:write");
  const employeeId = text(formData, "employeeId");
  const path = `/admin/employees/${employeeId}`;
  const windows: Array<{ dayOfWeek: number; startMinute: number; endMinute: number }> = [];
  try {
    for (let day = 0; day < 7; day += 1) {
      const start = text(formData, `start-${day}`);
      const end = text(formData, `end-${day}`);
      if (!start && !end) continue;
      const startMinute = parseMinute(start);
      const endMinute = parseMinute(end);
      if (startMinute === null || endMinute === null) {
        throw new DomainError("HOURS_INVALID", "שעות המשמרת לא תקינות.");
      }
      windows.push({ dayOfWeek: day, startMinute, endMinute });
    }
    await getDesk().saveHours({ businessId: businessProfile.id, employeeId, windows });
  } catch (error) {
    bounce(path, error);
  }
  refresh([path, "/book"]);
  redirect(path);
}

export async function addTimeOffAction(formData: FormData): Promise<void> {
  await gate("employees:write");
  const employeeId = text(formData, "employeeId");
  const path = `/admin/employees/${employeeId}`;
  try {
    const date = parseCivilDate(text(formData, "date"));
    const start = parseMinute(text(formData, "start"));
    const end = parseMinute(text(formData, "end"));
    if (start === null || end === null) throw new DomainError("TIME_OFF_INVALID", "שעות לא תקינות.");
    await getDesk().addTimeOff({
      businessId: businessProfile.id,
      employeeId,
      startsAt: zonedCivilTimeToUtc(date, start, businessProfile.timezone),
      endsAt: zonedCivilTimeToUtc(date, end, businessProfile.timezone),
      reason: text(formData, "reason") || null,
    });
  } catch (error) {
    bounce(path, error);
  }
  refresh([path, "/book"]);
  redirect(path);
}

export async function removeTimeOffAction(formData: FormData): Promise<void> {
  await gate("employees:write");
  const employeeId = text(formData, "employeeId");
  const path = `/admin/employees/${employeeId}`;
  try {
    await getDesk().removeTimeOff({ businessId: businessProfile.id, timeOffId: text(formData, "id") });
  } catch (error) {
    bounce(path, error);
  }
  refresh([path, "/book"]);
  redirect(path);
}

export async function saveSettingsAction(formData: FormData): Promise<void> {
  await gate("settings:write");
  const policy: BookingPolicy = {
    minimumNoticeMinutes: Number(text(formData, "minimumNoticeMinutes")),
    cancellationNoticeMinutes: Number(text(formData, "cancellationNoticeMinutes")),
    slotIntervalMinutes: Number(text(formData, "slotIntervalMinutes")),
    maxAdvanceDays: Number(text(formData, "maxAdvanceDays")),
    bufferMinutes: Number(text(formData, "bufferMinutes")),
    reminderLeadMinutes: Number(text(formData, "reminderLeadMinutes")),
  };
  try {
    await getDesk().saveProfile({
      businessId: businessProfile.id,
      phone: text(formData, "phone") || null,
      email: text(formData, "email") || null,
      address: text(formData, "address") || null,
    });
    await getDesk().savePolicy({ businessId: businessProfile.id, policy });
  } catch (error) {
    bounce("/admin/settings", error);
  }
  refresh(["/admin/settings", "/book"]);
  redirect("/admin/settings");
}

export async function saveCustomerAction(formData: FormData): Promise<void> {
  await gate("customers:write");
  const id = text(formData, "id");
  const path = `/admin/customers/${id}`;
  try {
    await getDesk().saveCustomer({
      businessId: businessProfile.id,
      customerId: id,
      name: text(formData, "name"),
      email: text(formData, "email") || null,
      phone: text(formData, "phone") || null,
      notes: text(formData, "notes") || null,
    });
  } catch (error) {
    bounce(path, error);
  }
  refresh(["/admin/customers", path]);
  redirect(path);
}
