import { BookingWizard } from "@barbershop/booking";
import Box from "@mui/material/Box";
import type { Metadata } from "next";
import { confirmBooking, getBookableSlots, joinBookingWaitlist, trackBookingStart } from "@/lib/booking-actions";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "קביעת תור" };

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string; employee?: string }>;
}) {
  const params = await searchParams;
  const shop = await loadShop();
  const employees = shop.employees.map((employee) => ({
    id: employee.id,
    name: employee.name,
    title: employee.title,
    serviceIds: shop.serviceIds.get(employee.id) ?? [],
    availability: (shop.availability.get(employee.id) ?? []).map((window) => ({
      dayOfWeek: window.dayOfWeek,
      startMinute: window.startMinute,
      endMinute: window.endMinute,
    })),
  }));

  return (
    <Box sx={{ px: 2, py: { xs: 5, md: 8 } }}>
      <BookingWizard
        businessName={shop.business.name}
        timeZone={shop.business.timezone}
        services={shop.services}
        addons={shop.addons}
        employees={employees}
        maxAdvanceDays={shop.business.policy.maxAdvanceDays}
        cancellationNote={`ביטול ושינוי עצמי עד ${shop.business.policy.cancellationNoticeMinutes} דקות לפני התור.`}
        initialServiceId={params.service}
        initialEmployeeId={params.employee}
        getSlots={getBookableSlots}
        onSubmit={confirmBooking}
        onJoinWaitlist={joinBookingWaitlist}
        onStart={trackBookingStart}
      />
    </Box>
  );
}
