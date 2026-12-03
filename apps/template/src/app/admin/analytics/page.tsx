import { AnalyticsPanel } from "@barbershop/admin";
import { hasPermission } from "@barbershop/auth";
import { civilDateToString } from "@barbershop/core";
import { formatMoney } from "@barbershop/ui";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { channelLabels, paymentMethodLabels, percent } from "@/lib/labels";
import { loadReport } from "@/lib/report";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "נתונים" };

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const session = await getSession();
  if (!session || !hasPermission(session.role, "analytics:read")) redirect("/admin?denied=1");
  const params = await searchParams;
  const shop = await loadShop();
  const { fromDate, toDate, report } = await loadReport(shop.business.timezone, params.from, params.to);
  const from = civilDateToString(fromDate);
  const to = civilDateToString(toDate);

  return (
    <Stack spacing={3}>
      <Stack component="form" direction={{ xs: "column", sm: "row" }} spacing={1} method="get">
        <TextField name="from" type="date" defaultValue={from} slotProps={{ inputLabel: { shrink: true } }} label="מ" />
        <TextField name="to" type="date" defaultValue={to} slotProps={{ inputLabel: { shrink: true } }} label="עד" />
        <Button type="submit" variant="contained">
          הצגה
        </Button>
        <Button href={`/admin/analytics/export?from=${from}&to=${to}`} component="a" variant="outlined">
          ייצוא
        </Button>
      </Stack>
      <AnalyticsPanel
        title="נתונים"
        stats={[
          { label: "הכנסות נטו", value: formatMoney(report.collectedRevenueCents) },
          {
            label: "ממוצע עסקה",
            value: report.averageTransactionCents === null ? "—" : formatMoney(report.averageTransactionCents),
          },
          { label: "תורים", value: String(report.bookings) },
          { label: "הושלמו", value: String(report.completed) },
          { label: "בוטלו", value: String(report.cancellations) },
          { label: "לא הגיעו", value: `${report.noShows} · ${percent(report.noShowRate)}` },
          { label: "הזמנה אונליין", value: percent(report.onlineShare) },
          { label: "המרה", value: percent(report.conversionRate) },
          { label: "הזמנה חוזרת", value: percent(report.rebookingRate) },
          { label: "שימור", value: percent(report.retentionRate) },
          { label: "ניצולת", value: percent(report.utilizationRate) },
        ]}
        bars={report.byService.map((service) => ({
          label: service.name,
          value: service.count,
          display: String(service.count),
        }))}
      />
      <Stack spacing={1}>
        <Typography variant="h4">צוות</Typography>
        {report.byEmployee.map((employee) => (
          <Typography key={employee.id}>
            {employee.name} · {employee.completed} הושלמו · {formatMoney(employee.revenueCents)} · ניצולת{" "}
            {percent(employee.utilization)}
          </Typography>
        ))}
      </Stack>
      <Stack spacing={0.5}>
        <Typography variant="h4">ערוצים ותשלום</Typography>
        {report.byChannel.map((row) => (
          <Typography key={row.channel}>
            {channelLabels[row.channel as keyof typeof channelLabels] ?? row.channel}: {row.count}
          </Typography>
        ))}
        {report.byMethod.map((row) => (
          <Typography key={row.method}>
            {paymentMethodLabels[row.method as keyof typeof paymentMethodLabels] ?? row.method}: {formatMoney(row.amountCents)}
          </Typography>
        ))}
      </Stack>
      <Stack spacing={0.5}>
        <Typography variant="body2" color="text.secondary">
          הכנסות נטו: סכום שנגבה פחות החזרים, לתורים שהתחילו בטווח.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          ממוצע עסקה: הכנסות נטו חלקי עסקאות ששולמו או הוחזרו.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          אי-הגעה: לא הגיעו חלקי תורים שלא בוטלו ושכבר הגיע זמנם.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          המרה: אישורי הזמנה אונליין חלקי כניסות לזרימת ההזמנה.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          הזמנה חוזרת: תורים שהושלמו שאחריהם נקבע תור נוסף. שימור: לקוחות עם תור שהושלם לפני הטווח וגם בתוכו.
        </Typography>
        <Typography variant="body2" color="text.secondary">
          ניצולת: דקות טיפול שהושלמו חלקי דקות משמרת, אחרי היעדרויות.
        </Typography>
      </Stack>
    </Stack>
  );
}
