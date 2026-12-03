"use client";

import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useBooking } from "../providers/booking-provider";

export function Confirmation() {
  const booking = useBooking();
  const confirmation = booking.confirmation;
  if (!confirmation) return null;

  return (
    <Stack spacing={1}>
      <Typography variant="h3">התור נקבע.</Typography>
      <Typography>
        {confirmation.serviceName} אצל {confirmation.employeeName}
      </Typography>
      <Typography color="text.secondary">
        {new Date(confirmation.startsAt).toLocaleString("he-IL", {
          timeZone: booking.timeZone,
          weekday: "long",
          month: "long",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}
      </Typography>
      <Typography>{confirmation.priceLabel}</Typography>
      <Typography color="text.secondary">{confirmation.paymentLabel}</Typography>
      <Typography>
        <BoxLink href={confirmation.manageUrl}>לביטול או שינוי של התור</BoxLink>
      </Typography>
    </Stack>
  );
}

function BoxLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} style={{ color: "inherit" }}>
      {children}
    </a>
  );
}
