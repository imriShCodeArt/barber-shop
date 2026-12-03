import { hasPermission } from "@barbershop/auth";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { addTimeOffAction, removeTimeOffAction, saveEmployeeAction, saveHoursAction } from "@/lib/admin-actions";
import { dayNames, formatMinute } from "@/lib/labels";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "איש צוות" };

export default async function EmployeeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const session = await getSession();
  const canEdit = session ? hasPermission(session.role, "employees:write") : false;
  const shop = await loadShop({ includeInactive: true });
  const employee = shop.employees.find((item) => item.id === id);
  if (!employee) notFound();
  const serviceIds = shop.serviceIds.get(employee.id) ?? [];
  const windows = shop.availability.get(employee.id) ?? [];
  const timeOff = shop.timeOff.filter((item) => item.employeeId === employee.id);

  return (
    <Stack spacing={3} sx={{ maxWidth: 720 }}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {employee.name}
      </Typography>
      <Flash message={query.error} />
      {canEdit ? (
        <Stack component="form" action={saveEmployeeAction} spacing={1.5}>
          <input type="hidden" name="id" value={employee.id} />
          <TextField name="name" label="שם" defaultValue={employee.name} required />
          <TextField name="title" label="תפקיד" defaultValue={employee.title ?? ""} />
          <TextField name="bio" label="כמה מילים" defaultValue={employee.bio ?? ""} multiline minRows={2} />
          <label>
            <input type="checkbox" name="active" defaultChecked={employee.active} /> פעיל
          </label>
          <Stack>
            {shop.services.map((service) => (
              <label key={service.id}>
                <input type="checkbox" name="serviceId" value={service.id} defaultChecked={serviceIds.includes(service.id)} />{" "}
                {service.name}
              </label>
            ))}
          </Stack>
          <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
            שמירת פרופיל
          </Button>
        </Stack>
      ) : (
        <Typography color="text.secondary">{employee.title}</Typography>
      )}
      <Stack component="form" action={canEdit ? saveHoursAction : undefined} spacing={1.5}>
        <Typography variant="h4">משמרות</Typography>
        <input type="hidden" name="employeeId" value={employee.id} />
        {dayNames.map((day, index) => {
          const window = windows.find((item) => item.dayOfWeek === index);
          return (
            <Stack key={day} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography sx={{ width: 72 }}>{day}</Typography>
              <TextField
                name={`start-${index}`}
                type="time"
                defaultValue={window ? formatMinute(window.startMinute) : ""}
                disabled={!canEdit}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                name={`end-${index}`}
                type="time"
                defaultValue={window ? formatMinute(window.endMinute) : ""}
                disabled={!canEdit}
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Stack>
          );
        })}
        {canEdit ? (
          <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
            שמירת משמרות
          </Button>
        ) : null}
      </Stack>
      <Stack spacing={1.5}>
        <Typography variant="h4">היעדרות</Typography>
        {timeOff.map((item) => (
          <Stack key={item.id} direction="row" spacing={1} sx={{ alignItems: "center" }}>
            <Typography>
              {new Intl.DateTimeFormat("he-IL", {
                timeZone: shop.business.timezone,
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
              }).format(item.startsAt)}
              {" – "}
              {new Intl.DateTimeFormat("he-IL", {
                timeZone: shop.business.timezone,
                hour: "numeric",
                minute: "2-digit",
              }).format(item.endsAt)}
              {item.reason ? ` · ${item.reason}` : ""}
            </Typography>
            {canEdit ? (
              <form action={removeTimeOffAction}>
                <input type="hidden" name="employeeId" value={employee.id} />
                <input type="hidden" name="id" value={item.id} />
                <Button type="submit" size="small" color="inherit">
                  הסרה
                </Button>
              </form>
            ) : null}
          </Stack>
        ))}
        {canEdit ? (
          <Stack component="form" action={addTimeOffAction} spacing={1.5}>
            <input type="hidden" name="employeeId" value={employee.id} />
            <TextField name="date" type="date" label="תאריך" required slotProps={{ inputLabel: { shrink: true } }} />
            <TextField name="start" type="time" label="מהשעה" required slotProps={{ inputLabel: { shrink: true } }} />
            <TextField name="end" type="time" label="עד השעה" required slotProps={{ inputLabel: { shrink: true } }} />
            <TextField name="reason" label="סיבה" />
            <Button type="submit" variant="outlined" sx={{ alignSelf: "flex-start" }}>
              הוספת היעדרות
            </Button>
          </Stack>
        ) : null}
      </Stack>
    </Stack>
  );
}
