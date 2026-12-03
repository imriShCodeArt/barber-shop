"use client";

import { formatDuration, formatMoney } from "@barbershop/ui";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useBooking } from "../providers/booking-provider";

export function AddonStep() {
  const booking = useBooking();

  return (
    <Stack spacing={1.25}>
      <Typography color="text.secondary">אפשר להמשיך בלי תוספת.</Typography>
      {booking.addons.map((addon) => {
        const selected = booking.selectedAddons.some((item) => item.id === addon.id);
        return (
          <Button
            key={addon.id}
            onClick={() => booking.toggleAddon(addon.id)}
            variant={selected ? "contained" : "outlined"}
            color={selected ? "primary" : "inherit"}
            sx={{ justifyContent: "space-between", borderColor: "divider", px: 2, py: 1.5 }}
          >
            <span>{addon.name}</span>
            <span>
              {formatMoney(addon.priceCents)} · {formatDuration(addon.durationMinutes)}
            </span>
          </Button>
        );
      })}
      <Button variant="contained" onClick={booking.continueAddons}>
        המשך
      </Button>
    </Stack>
  );
}
