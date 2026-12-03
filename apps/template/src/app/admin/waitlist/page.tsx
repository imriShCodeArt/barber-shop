import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Flash } from "@/components/Flash";
import { closeWaitlistEntry } from "@/lib/admin-actions";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "רשימת המתנה" };

export default async function WaitlistPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const shop = await loadShop({ includeInactive: true });
  const open = shop.waitlist.filter((entry) => entry.status === "OPEN");

  return (
    <Stack spacing={2}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        רשימת המתנה
      </Typography>
      <Flash message={params.error} />
      <Typography color="text.secondary">הצוות ממלא שעות שהתפנו. אין התאמה אוטומטית.</Typography>
      {open.length === 0 ? <Typography color="text.secondary">הרשימה ריקה.</Typography> : null}
      {open.map((entry) => {
        const customer = shop.customers.find((item) => item.id === entry.customerId);
        const service = shop.services.find((item) => item.id === entry.serviceId);
        const employee = shop.employees.find((item) => item.id === entry.employeeId);
        return (
          <Stack key={entry.id} spacing={0.5} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1.5 }}>
            <Typography>
              {customer?.name ?? "אורח"} · {service?.name ?? "שירות"}
              {employee ? ` · ${employee.name}` : " · כל ספר"}
            </Typography>
            <Typography color="text.secondary">
              {customer?.phone ?? "—"}
              {entry.notes ? ` · ${entry.notes}` : ""}
            </Typography>
            <form action={closeWaitlistEntry}>
              <input type="hidden" name="id" value={entry.id} />
              <Button type="submit" variant="outlined" size="small">
                סגירה
              </Button>
            </form>
          </Stack>
        );
      })}
    </Stack>
  );
}
