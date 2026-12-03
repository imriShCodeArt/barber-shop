import { DayCalendar } from "@barbershop/admin";
import {
  civilDateToString,
  formatDayLabel,
  parseCivilDate,
  upcomingOpenDates,
  zonedDayRange,
} from "@barbershop/core";
import type { Metadata } from "next";
import { toAppointmentRow } from "@/lib/present";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "יומן" };

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const shop = await loadShop({ includeInactive: true });
  const windows = [...shop.availability.values()].flat();
  const dates = upcomingOpenDates({
    timeZone: shop.business.timezone,
    windows,
    count: 8,
    maxAdvanceDays: shop.business.policy.maxAdvanceDays,
  });
  const selected = params.date ?? (dates[0] ? civilDateToString(dates[0]) : "");
  const selectedDate = selected ? parseCivilDate(selected) : null;
  const range = selectedDate ? zonedDayRange(selectedDate, shop.business.timezone) : null;
  const rows = shop.appointments
    .filter(
      (appointment) =>
        range && appointment.startsAt < range.to && appointment.endsAt > range.from,
    )
    .map((appointment) => toAppointmentRow(appointment, shop));

  return (
    <DayCalendar
      label={selectedDate ? formatDayLabel(selectedDate, shop.business.timezone) : "יומן"}
      dates={dates.map((date) => {
        const iso = civilDateToString(date);
        return {
          href: `/admin/calendar?date=${iso}`,
          label: formatDayLabel(date, shop.business.timezone),
          active: iso === selected,
        };
      })}
      rows={rows}
    />
  );
}
