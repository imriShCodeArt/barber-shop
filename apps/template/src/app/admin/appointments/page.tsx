import { AppointmentTable } from "@barbershop/admin";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Flash } from "@/components/Flash";
import { createManualBooking } from "@/lib/admin-actions";
import { toAppointmentRow } from "@/lib/present";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "תורים" };

export default async function AppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const shop = await loadShop({ includeInactive: true });
  const rows = [...shop.appointments]
    .sort((left, right) => right.startsAt.getTime() - left.startsAt.getTime())
    .map((appointment) => toAppointmentRow(appointment, shop));

  return (
    <Stack spacing={3}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        תורים
      </Typography>
      <Flash message={params.error} />
      <Stack component="form" action={createManualBooking} spacing={1.5} sx={{ maxWidth: 640 }}>
        <Typography variant="h4">תור מהדלפק</Typography>
        <TextField name="name" label="שם" required />
        <TextField name="phone" label="טלפון" required slotProps={{ htmlInput: { dir: "ltr" } }} />
        <TextField name="email" label="אימייל" type="email" slotProps={{ htmlInput: { dir: "ltr" } }} />
        <TextField select name="serviceId" label="שירות" defaultValue={shop.services[0]?.id ?? ""} slotProps={{ select: { native: true } }}>
          {shop.services.filter((service) => service.active).map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </TextField>
        <TextField select name="employeeId" label="ספר" defaultValue={shop.employees[0]?.id ?? ""} slotProps={{ select: { native: true } }}>
          {shop.employees.filter((employee) => employee.active).map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.name}
            </option>
          ))}
        </TextField>
        <TextField select name="channel" label="ערוץ" defaultValue="PHONE" slotProps={{ select: { native: true } }}>
          <option value="PHONE">טלפון</option>
          <option value="WHATSAPP">וואטסאפ</option>
          <option value="WALK_IN">מזדמן</option>
          <option value="ONLINE">אתר</option>
        </TextField>
        <TextField name="date" label="תאריך" type="date" required slotProps={{ inputLabel: { shrink: true } }} />
        <TextField name="time" label="שעה" type="time" required slotProps={{ inputLabel: { shrink: true } }} />
        <TextField name="notes" label="הערות" />
        <label>
          <input type="checkbox" name="arrived" /> הלקוח כבר כאן
        </label>
        <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
          שמירת תור
        </Button>
      </Stack>
      <AppointmentTable rows={rows} />
    </Stack>
  );
}
