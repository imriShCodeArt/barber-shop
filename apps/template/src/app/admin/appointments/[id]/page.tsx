import { allowedTransitions, formatTimeInZone } from "@barbershop/core";
import { hasPermission } from "@barbershop/auth";
import { formatMoney } from "@barbershop/ui";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import {
  markAppointmentLate,
  recordAppointmentPayment,
  refundAppointmentPayment,
  rescheduleAppointment,
  setAppointmentStatus,
} from "@/lib/admin-actions";
import { getDesk } from "@/lib/desk";
import { channelLabels, messageStatusLabels, paymentMethodLabels, paymentStatusLabels, statusLabels } from "@/lib/labels";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "תור" };

export default async function AppointmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string; error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const session = await getSession();
  const shop = await loadShop({ includeInactive: true });
  const appointment = shop.appointments.find((item) => item.id === id);
  if (!appointment) notFound();

  const customer = shop.customers.find((item) => item.id === appointment.customerId);
  const service = shop.services.find((item) => item.id === appointment.serviceId);
  const employee = shop.employees.find((item) => item.id === appointment.employeeId);
  const payments = shop.payments.filter((payment) => payment.appointmentId === appointment.id);
  const messages = shop.messages.filter((message) => message.appointmentId === appointment.id);
  const logs = shop.logs.filter((log) => log.appointmentId === appointment.id);
  const transitions = allowedTransitions(appointment.status);
  let slots: Array<{ startsAt: string; label: string }> = [];
  if (query.date) {
    try {
      const quoted = await getDesk().getSlots({
        businessId: shop.business.id,
        employeeId: appointment.employeeId,
        serviceId: appointment.serviceId,
        date: query.date,
        lockedAddons: appointment.addons,
        excludeAppointmentId: appointment.id,
        ignoreNotice: true,
      });
      slots = quoted.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        label: formatTimeInZone(slot.startsAt, shop.business.timezone),
      }));
    } catch {
      slots = [];
    }
  }

  return (
    <Stack spacing={3}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {customer?.name ?? "אורח"}
      </Typography>
      <Flash message={query.error} />
      <Typography>
        {service?.name ?? "שירות"}
        {appointment.addons.length > 0 ? ` + ${appointment.addons.map((addon) => addon.name).join(", ")}` : ""} אצל{" "}
        {employee?.name ?? "ספר"}
      </Typography>
      <Typography color="text.secondary">
        {statusLabels[appointment.status]}
        {appointment.late ? " · איחור" : ""} · {channelLabels[appointment.channel]} · {formatMoney(appointment.priceCents)}
      </Typography>
      <Typography color="text.secondary">
        ניהול לאורח: /manage/{appointment.manageToken}
      </Typography>
      {appointment.notes ? <Typography>{appointment.notes}</Typography> : null}
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        {transitions.map((status) => (
          <form key={status} action={setAppointmentStatus}>
            <input type="hidden" name="id" value={appointment.id} />
            <input type="hidden" name="status" value={status} />
            <Button type="submit" variant={status === "CANCELLED" || status === "NO_SHOW" ? "outlined" : "contained"}>
              {statusLabels[status]}
            </Button>
          </form>
        ))}
        {appointment.status === "CONFIRMED" || appointment.status === "CHECKED_IN" ? (
          <form action={markAppointmentLate}>
            <input type="hidden" name="id" value={appointment.id} />
            <Button type="submit" variant="outlined">
              סימון איחור
            </Button>
          </form>
        ) : null}
      </Stack>
      <Stack spacing={1}>
        <Typography variant="h4">תשלום</Typography>
        {payments.map((payment) => (
          <Stack key={payment.id} direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
            <Typography>
              {paymentMethodLabels[payment.method]} · {paymentStatusLabels[payment.status]} ·{" "}
              {formatMoney(payment.amountCents)}
              {payment.refundedCents > 0 && payment.refundedCents < payment.amountCents
                ? ` · הוחזר ${formatMoney(payment.refundedCents)}`
                : ""}
            </Typography>
            {payment.status === "PAID" && session && hasPermission(session.role, "payments:refund") ? (
              <form action={refundAppointmentPayment}>
                <input type="hidden" name="appointmentId" value={appointment.id} />
                <input type="hidden" name="paymentId" value={payment.id} />
                <Button type="submit" size="small" color="inherit">
                  החזר מלא
                </Button>
              </form>
            ) : null}
          </Stack>
        ))}
        <Stack component="form" action={recordAppointmentPayment} spacing={1.5} sx={{ maxWidth: 420 }}>
          <input type="hidden" name="id" value={appointment.id} />
          <TextField select name="method" label="אמצעי" defaultValue="CASH" slotProps={{ select: { native: true } }}>
            <option value="CASH">מזומן</option>
            <option value="TERMINAL">מסוף</option>
            <option value="ONLINE">אתר</option>
            <option value="OTHER">אחר</option>
          </TextField>
          <TextField
            name="amount"
            label="סכום בשקלים"
            type="number"
            defaultValue={appointment.priceCents / 100}
            slotProps={{ htmlInput: { min: 0, step: "0.01" } }}
          />
          <TextField name="note" label="הערה" />
          <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
            רישום תשלום
          </Button>
        </Stack>
      </Stack>
      {["PENDING", "CONFIRMED", "CHECKED_IN"].includes(appointment.status) ? (
        <Stack spacing={1.5}>
          <Typography variant="h4">העברת מועד</Typography>
          <Stack component="form" direction="row" spacing={1} method="get">
            <TextField name="date" type="date" defaultValue={query.date ?? ""} required slotProps={{ inputLabel: { shrink: true } }} />
            <Button type="submit" variant="outlined">
              שעות
            </Button>
          </Stack>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {slots.map((slot) => (
              <form key={slot.startsAt} action={rescheduleAppointment}>
                <input type="hidden" name="id" value={appointment.id} />
                <input type="hidden" name="employeeId" value={appointment.employeeId} />
                <input type="hidden" name="startsAt" value={slot.startsAt} />
                <Button type="submit" variant="outlined">
                  {slot.label}
                </Button>
              </form>
            ))}
          </Stack>
        </Stack>
      ) : null}
      <Stack spacing={1}>
        <Typography variant="h4">הודעות</Typography>
        {messages.length === 0 ? <Typography color="text.secondary">עדיין אין הודעות.</Typography> : null}
        {messages.map((message) => (
          <Stack key={message.id} spacing={0.5}>
            <Typography>
              {message.subject} · {messageStatusLabels[message.status]}
            </Typography>
            <Typography color="text.secondary">{message.body}</Typography>
          </Stack>
        ))}
      </Stack>
      <Stack spacing={0.5}>
        <Typography variant="h4">יומן</Typography>
        {logs.map((log) => (
          <Typography key={log.id} color="text.secondary">
            {log.summary}
          </Typography>
        ))}
      </Stack>
    </Stack>
  );
}
