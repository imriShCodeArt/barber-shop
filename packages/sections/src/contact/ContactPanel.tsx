"use client";

import { PageContainer } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { ContactDetails } from "../types";

export function ContactPanel({
  title = "איך מגיעים",
  details,
}: {
  title?: string;
  details: ContactDetails;
}) {
  return (
    <PageContainer width="md">
      <Typography variant="h2" sx={{ fontSize: { xs: "2.6rem", md: "4rem" }, mb: 4 }}>
        {title}
      </Typography>
      <Box sx={{ display: "grid", gap: 4, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        <Stack spacing={1}>
          <Typography variant="overline">כתובת</Typography>
          <Typography variant="h4">{details.address}</Typography>
          <Typography>
            <Box component="bdi" dir="ltr">
              {details.phone}
            </Box>
          </Typography>
          <Typography>
            <Box component="bdi" dir="ltr">
              {details.email}
            </Box>
          </Typography>
        </Stack>
        <Stack spacing={1}>
          <Typography variant="overline">שעות</Typography>
          {details.hours.map((row) => (
            <Box key={row.days} sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
              <Typography>{row.days}</Typography>
              <Typography color="text.secondary">{row.hours}</Typography>
            </Box>
          ))}
        </Stack>
      </Box>
    </PageContainer>
  );
}
