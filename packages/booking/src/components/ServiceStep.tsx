"use client";

import { formatDuration, formatMoney } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useBooking } from "../providers/booking-provider";

export function ServiceStep() {
  const booking = useBooking();

  return (
    <Stack spacing={1.25}>
      {booking.services.map((service) => (
        <Button
          key={service.id}
          onClick={() => booking.selectService(service.id)}
          variant="outlined"
          color="inherit"
          sx={{
            justifyContent: "space-between",
            textAlign: "left",
            borderRadius: 1,
            px: 2,
            py: 1.5,
            borderColor: "divider",
          }}
        >
          <Box>
            <Typography sx={{ fontWeight: 650 }}>{service.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              {service.description}
            </Typography>
          </Box>
          <Stack sx={{ alignItems: "flex-end", ml: 2 }}>
            <Typography>{formatMoney(service.priceCents)}</Typography>
            <Typography variant="body2" color="text.secondary">
              {formatDuration(service.durationMinutes)}
            </Typography>
          </Stack>
        </Button>
      ))}
    </Stack>
  );
}
