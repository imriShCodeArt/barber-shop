import { formatMoney } from "@barbershop/ui";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { saveCustomerAction } from "@/lib/admin-actions";
import { paymentStatusLabels, statusLabels } from "@/lib/labels";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "לקוח" };

export default async function CustomerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const shop = await loadShop({ includeInactive: true });
  const customer = shop.customers.find((item) => item.id === id);
  if (!customer) notFound();
  const visits = shop.appointments.filter((appointment) => appointment.customerId === customer.id);

  return (
    <Stack spacing={3} sx={{ maxWidth: 720 }}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {customer.name}
      </Typography>
      <Flash message={query.error} />
      <Stack component="form" action={saveCustomerAction} spacing={1.5}>
        <input type="hidden" name="id" value={customer.id} />
        <TextField name="name" label="שם" defaultValue={customer.name} required />
        <TextField name="email" label="אימייל" defaultValue={customer.email ?? ""} slotProps={{ htmlInput: { dir: "ltr" } }} />
        <TextField name="phone" label="טלפון" defaultValue={customer.phone ?? ""} slotProps={{ htmlInput: { dir: "ltr" } }} />
        <TextField name="notes" label="הערות" defaultValue={customer.notes ?? ""} multiline minRows={2} />
        <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
          שמירה
        </Button>
      </Stack>
      <Stack spacing={1}>
        <Typography variant="h4">תורים</Typography>
        {visits.map((appointment) => {
          const service = shop.services.find((item) => item.id === appointment.serviceId);
          const paid = shop.payments
            .filter((payment) => payment.appointmentId === appointment.id)
            .map((payment) => {
              if (payment.refundedCents > 0 && payment.refundedCents < payment.amountCents) {
                return `${paymentStatusLabels[payment.status]} ${formatMoney(payment.amountCents - payment.refundedCents)} · הוחזר ${formatMoney(payment.refundedCents)}`;
              }
              if (payment.status === "REFUNDED") {
                return `הוחזר ${formatMoney(payment.refundedCents || payment.amountCents)}`;
              }
              return `${paymentStatusLabels[payment.status]} ${formatMoney(payment.amountCents)}`;
            })
            .join(" · ");
          return (
            <Typography key={appointment.id}>
              <Link href={`/admin/appointments/${appointment.id}`} style={{ color: "inherit" }}>
                {statusLabels[appointment.status]} · {service?.name ?? "שירות"} · {formatMoney(appointment.priceCents)}
              </Link>
              {paid ? ` · ${paid}` : ""}
              {" · "}
              <Link href={`/book?service=${appointment.serviceId}&employee=${appointment.employeeId}`}>תור נוסף</Link>
            </Typography>
          );
        })}
      </Stack>
    </Stack>
  );
}
