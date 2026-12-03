"use server";

import { DomainError, formatTimeInZone } from "@barbershop/core";
import type { BookingRequest, BookingSubmission, SlotChoice, WaitlistResult } from "@barbershop/booking";
import { formatMoney } from "@barbershop/ui";
import { cookies } from "next/headers";
import { businessProfile } from "@/config/business";
import { getDesk } from "./desk";
import { paymentStatusLabels } from "./labels";
import { requestOrigin } from "./origin";

export async function getBookableSlots(input: {
  serviceId: string;
  employeeId: string;
  date: string;
  addonIds: string[];
}): Promise<SlotChoice[]> {
  const slots = await getDesk().getSlots({
    businessId: businessProfile.id,
    ...input,
  });
  return slots.map((slot) => ({
    startsAt: slot.startsAt.toISOString(),
    endsAt: slot.endsAt.toISOString(),
    label: formatTimeInZone(slot.startsAt, businessProfile.timezone),
  }));
}

export async function confirmBooking(input: BookingRequest): Promise<BookingSubmission> {
  try {
    const result = await getDesk().book({
      businessId: businessProfile.id,
      employeeId: input.employeeId,
      serviceId: input.serviceId,
      startsAt: new Date(input.startsAt),
      addonIds: input.addonIds,
      customer: input.customer,
      payOnline: input.payOnline,
      origin: await requestOrigin(),
    });
    return {
      ok: true,
      confirmation: {
        confirmationId: result.appointmentId,
        startsAt: result.startsAt.toISOString(),
        endsAt: result.endsAt.toISOString(),
        serviceName: result.serviceName,
        employeeName: result.employeeName,
        customerName: result.customerName,
        manageUrl: `/manage/${result.manageToken}`,
        priceLabel: formatMoney(result.priceCents),
        paymentLabel: paymentStatusLabels[result.paymentStatus],
      },
    };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, message: error.message };
    throw error;
  }
}

export async function joinBookingWaitlist(input: {
  serviceId: string;
  employeeId: string;
  customer: { name: string; phone: string; notes?: string };
}): Promise<WaitlistResult> {
  try {
    await getDesk().joinWaitlist({
      businessId: businessProfile.id,
      serviceId: input.serviceId,
      employeeId: input.employeeId,
      customer: input.customer,
    });
    return { ok: true, message: "נרשמתם לרשימת ההמתנה. כשיתפנה מקום, הצוות ייצור קשר." };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, message: error.message };
    throw error;
  }
}

export async function trackBookingStart(): Promise<void> {
  const jar = await cookies();
  if (jar.get("booking_started")) return;
  jar.set("booking_started", "1", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 6 });
  await getDesk().trackStart(businessProfile.id);
}

export async function cancelManagedBooking(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  try {
    await getDesk().guestCancel({ token, origin: await requestOrigin() });
  } catch (error) {
    if (error instanceof DomainError) {
      const { redirect } = await import("next/navigation");
      redirect(`/manage/${token}?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  const { redirect } = await import("next/navigation");
  redirect(`/manage/${token}`);
}

export async function rescheduleManagedBooking(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "");
  const startsAt = String(formData.get("startsAt") ?? "");
  try {
    await getDesk().guestReschedule({
      token,
      startsAt: new Date(startsAt),
      origin: await requestOrigin(),
    });
  } catch (error) {
    if (error instanceof DomainError) {
      const { redirect } = await import("next/navigation");
      redirect(`/manage/${token}?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  const { redirect } = await import("next/navigation");
  redirect(`/manage/${token}`);
}
