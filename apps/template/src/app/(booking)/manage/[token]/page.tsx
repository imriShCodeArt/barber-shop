import { canCancelAppointment, formatTimeInZone } from "@barbershop/core";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { cancelManagedBooking, rescheduleManagedBooking } from "@/lib/booking-actions";
import { getDesk } from "@/lib/desk";
import { channelLabels, paymentStatusLabels, statusLabels } from "@/lib/labels";
import { businessProfile } from "@/config/business";
import { loadShop } from "@/lib/shop";
import { formatMoney } from "@barbershop/ui";

export const metadata: Metadata = { title: "התור שלי" };

export default async function ManageBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  const shop = await loadShop({ includeInactive: true });
  const appointment = shop.appointments.find((item) => item.manageToken === token);
  if (!appointment || appointment.businessId !== businessProfile.id) notFound();

  const service = shop.services.find((item) => item.id === appointment.serviceId);
  const employee = shop.employees.find((item) => item.id === appointment.employeeId);
  const customer = shop.customers.find((item) => item.id === appointment.customerId);
  const payments = shop.payments.filter((payment) => payment.appointmentId === appointment.id);
  const decision = canCancelAppointment({
    startsAt: appointment.startsAt,
    now: new Date(),
    policy: shop.business.policy,
  });
  const editable = appointment.status === "CONFIRMED" || appointment.status === "PENDING";
  let slots: Array<{ startsAt: string; label: string }> = [];
  if (query.date && editable && decision.allowed) {
    try {
      const quoted = await getDesk().getSlots({
        businessId: shop.business.id,
        employeeId: appointment.employeeId,
        serviceId: appointment.serviceId,
        date: query.date,
        lockedAddons: appointment.addons,
      });
      slots = quoted.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        label: formatTimeInZone(slot.startsAt, shop.business.timezone),
      }));
    } catch {
      slots = [];
    }
  }
  const serviceEnd = new Date(appointment.startsAt.getTime() + appointment.durationMinutes * 60_000);

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", px: 2, py: { xs: 5, md: 8 } }}>
      <Stack spacing={2}>
        <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
          התור של {customer?.name ?? "אורח"}
        </Typography>
        <Flash message={query.error} />
        <Typography>
          {service?.name ?? "שירות"}
          {appointment.addons.length > 0 ? ` + ${appointment.addons.map((addon) => addon.name).join(", ")}` : ""} אצל{" "}
          {employee?.name ?? "ספר"}
        </Typography>
        <Typography color="text.secondary">
          {new Intl.DateTimeFormat("he-IL", {
            timeZone: shop.business.timezone,
            weekday: "long",
            day: "numeric",
            month: "long",
            hour: "numeric",
            minute: "2-digit",
          }).format(appointment.startsAt)}
          {" – "}
          {formatTimeInZone(serviceEnd, shop.business.timezone)}
        </Typography>
        <Typography>
          {statusLabels[appointment.status]} · {channelLabels[appointment.channel]} · {formatMoney(appointment.priceCents)}
        </Typography>
        {payments.map((payment) => (
          <Typography key={payment.id} color="text.secondary">
            {paymentStatusLabels[payment.status]} · {formatMoney(payment.amountCents - payment.refundedCents)}
          </Typography>
        ))}
        {editable && decision.allowed ? (
          <Stack spacing={2}>
            <form action={cancelManagedBooking}>
              <input type="hidden" name="token" value={token} />
              <Button type="submit" color="inherit" variant="outlined">
                ביטול התור
              </Button>
            </form>
            <Stack component="form" direction="row" spacing={1} method="get">
              <Box
                component="input"
                type="date"
                name="date"
                defaultValue={query.date ?? ""}
                required
                sx={{ border: "1px solid", borderColor: "divider", px: 1, py: 1, bgcolor: "background.paper" }}
              />
              <Button type="submit" variant="outlined">
                שעות פנויות
              </Button>
            </Stack>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              {slots.map((slot) => (
                <form key={slot.startsAt} action={rescheduleManagedBooking}>
                  <input type="hidden" name="token" value={token} />
                  <input type="hidden" name="startsAt" value={slot.startsAt} />
                  <Button type="submit" variant="contained">
                    {slot.label}
                  </Button>
                </form>
              ))}
            </Stack>
            {query.date && slots.length === 0 ? <Typography color="text.secondary">אין שעות פנויות ביום הזה.</Typography> : null}
          </Stack>
        ) : (
          <Typography color="text.secondary">
            {editable ? decision.reason : "התור כבר לא ניתן לשינוי עצמי."}{" "}
            {shop.business.phone ? `אפשר להתקשר: ${shop.business.phone}` : null}
          </Typography>
        )}
        {appointment.status === "COMPLETED" ? (
          <Button href={`/book?service=${appointment.serviceId}&employee=${appointment.employeeId}`} component="a" variant="contained">
            קביעת תור נוסף
          </Button>
        ) : null}
        <Typography variant="body2" color="text.secondary">
          הקישור הזה פותח רק את התור הזה.
        </Typography>
      </Stack>
    </Box>
  );
}
