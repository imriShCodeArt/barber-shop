import { Dashboard } from "@barbershop/admin";
import { civilDateInZone, zonedDayRange } from "@barbershop/core";
import { formatMoney } from "@barbershop/ui";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { businessProfile } from "@/config/business";
import { getDesk } from "@/lib/desk";
import { requestOrigin } from "@/lib/origin";
import { toAppointmentRow } from "@/lib/present";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "לוח בקרה" };

export default async function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const params = await searchParams;
  const reminders = await getDesk().sendDueReminders({
    businessId: businessProfile.id,
    origin: await requestOrigin(),
  });
  const shop = await loadShop();
  const today = civilDateInZone(new Date(), shop.business.timezone);
  const range = zonedDayRange(today, shop.business.timezone);
  const todayAppointments = shop.appointments.filter(
    (appointment) =>
      appointment.startsAt >= range.from &&
      appointment.startsAt < range.to &&
      appointment.status !== "CANCELLED",
  );
  const collected = shop.payments
    .filter((payment) => payment.status === "PAID" || payment.status === "REFUNDED")
    .filter((payment) => todayAppointments.some((appointment) => appointment.id === payment.appointmentId))
    .reduce((sum, payment) => sum + payment.amountCents - payment.refundedCents, 0);
  const openWaitlist = shop.waitlist.filter((entry) => entry.status === "OPEN").length;
  const now = new Date();
  const upcoming = shop.appointments
    .filter((appointment) => appointment.startsAt >= now && appointment.status !== "CANCELLED")
    .slice(0, 5)
    .map((appointment) => toAppointmentRow(appointment, shop));

  return (
    <>
      {params.denied ? (
        <Typography color="error" sx={{ mb: 2 }}>
          אין הרשאה למסך הזה.
        </Typography>
      ) : null}
      {reminders > 0 ? (
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          נרשמו {reminders} תזכורות.
        </Typography>
      ) : null}
      <Dashboard
        heading="היום"
        stats={[
          { label: "בספר", value: String(todayAppointments.length) },
          { label: "נגבה היום", value: formatMoney(collected) },
          { label: "ממתינים", value: String(openWaitlist) },
          { label: "לקוחות", value: String(shop.customers.length) },
        ]}
        upcoming={upcoming}
      />
    </>
  );
}
