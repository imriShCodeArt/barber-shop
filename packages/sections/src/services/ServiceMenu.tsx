"use client";

import { formatDuration, formatMoney, PageContainer } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ServiceItem } from "../types";

export function ServiceMenu({
  eyebrow = "שירותים",
  title = "התפריט",
  intro,
  services,
}: {
  eyebrow?: string;
  title?: string;
  intro?: string;
  services: ServiceItem[];
}) {
  return (
    <PageContainer>
      <Stack spacing={1} sx={{ mb: 5, maxWidth: 560 }}>
        <Typography variant="overline" color="primary">
          {eyebrow}
        </Typography>
        <Typography variant="h2" sx={{ fontSize: { xs: "2.6rem", md: "4rem" } }}>
          {title}
        </Typography>
        {intro ? <Typography color="text.secondary">{intro}</Typography> : null}
      </Stack>
      <Stack divider={<Box sx={{ borderBottom: 1, borderColor: "divider" }} />}>
        {services.map((service) => (
          <Box
            key={service.name}
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: { xs: "1fr", md: "1fr auto" },
              py: 2.5,
              alignItems: "baseline",
            }}
          >
            <Box>
              <Typography variant="h4">{service.name}</Typography>
              {service.description ? (
                <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                  {service.description}
                </Typography>
              ) : null}
            </Box>
            <Stack direction="row" spacing={2} sx={{ justifyContent: { md: "flex-end" } }}>
              <Typography color="text.secondary">{formatDuration(service.durationMinutes)}</Typography>
              <Typography sx={{ minWidth: 72, textAlign: "right" }}>
                {formatMoney(service.priceCents)}
              </Typography>
            </Stack>
          </Box>
        ))}
      </Stack>
    </PageContainer>
  );
}
