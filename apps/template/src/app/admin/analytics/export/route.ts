import { hasPermission } from "@barbershop/auth";
import { zonedDayRange } from "@barbershop/core";
import { loadReport, reportCsv } from "@/lib/report";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export async function GET(request: Request): Promise<Response> {
  const session = await getSession();
  if (!session || !hasPermission(session.role, "analytics:read")) {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const shop = await loadShop({ includeInactive: true });
  const { fromDate, toDate } = await loadReport(
    shop.business.timezone,
    url.searchParams.get("from") ?? undefined,
    url.searchParams.get("to") ?? undefined,
  );
  const csv = reportCsv(shop, zonedDayRange(fromDate, shop.business.timezone).from, zonedDayRange(toDate, shop.business.timezone).to);

  return new Response(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=northline-report.csv",
    },
  });
}
