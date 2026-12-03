import { EmployeeTable } from "@barbershop/admin";
import { hasPermission } from "@barbershop/auth";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Flash } from "@/components/Flash";
import { saveEmployeeAction } from "@/lib/admin-actions";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "צוות" };

export default async function EmployeesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const canEdit = session ? hasPermission(session.role, "employees:write") : false;
  const shop = await loadShop({ includeInactive: true });

  return (
    <Stack spacing={3}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        ספרים
      </Typography>
      <Flash message={params.error} />
      {canEdit ? (
        <Stack component="form" action={saveEmployeeAction} spacing={1.5} sx={{ maxWidth: 640 }}>
          <Typography variant="h4">איש צוות חדש</Typography>
          <TextField name="name" label="שם" required />
          <TextField name="title" label="תפקיד" />
          <TextField name="bio" label="כמה מילים" />
          <label>
            <input type="checkbox" name="active" defaultChecked /> פעיל
          </label>
          <Stack>
            {shop.services.map((service) => (
              <label key={service.id}>
                <input type="checkbox" name="serviceId" value={service.id} /> {service.name}
              </label>
            ))}
          </Stack>
          <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
            הוספה
          </Button>
        </Stack>
      ) : null}
      <EmployeeTable
        rows={shop.employees.map((employee) => {
          const ids = shop.serviceIds.get(employee.id) ?? [];
          const names = shop.services.filter((service) => ids.includes(service.id)).map((service) => service.name);
          return {
            id: employee.id,
            href: `/admin/employees/${employee.id}`,
            name: employee.name,
            title: employee.title ?? "ספר",
            services: names.join(", "),
          };
        })}
      />
    </Stack>
  );
}
