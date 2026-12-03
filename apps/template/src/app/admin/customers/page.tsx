import { CustomerTable } from "@barbershop/admin";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "לקוחות" };

export default async function CustomersPage() {
  const shop = await loadShop({ includeInactive: true });

  return (
    <Stack spacing={3}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        לקוחות
      </Typography>
      <CustomerTable
        rows={shop.customers.map((customer) => ({
          id: customer.id,
          href: `/admin/customers/${customer.id}`,
          name: customer.name,
          email: customer.email ?? "—",
          phone: customer.phone ?? "—",
          visits: shop.appointments.filter((appointment) => appointment.customerId === customer.id).length,
        }))}
      />
    </Stack>
  );
}
