"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { AppointmentTable } from "../appointments/AppointmentTable";
import type { AppointmentRow, Stat } from "../types";

export function Dashboard({
  heading,
  stats,
  upcoming,
}: {
  heading: string;
  stats: Stat[];
  upcoming: AppointmentRow[];
}) {
  return (
    <Stack spacing={4}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {heading}
      </Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" } }}>
        {stats.map((stat) => (
          <Box key={stat.label} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1.5 }}>
            <Typography variant="overline" color="text.secondary">
              {stat.label}
            </Typography>
            <Typography variant="h3">{stat.value}</Typography>
          </Box>
        ))}
      </Box>
      <Stack spacing={1.5}>
        <Typography variant="h4">בהמשך</Typography>
        <AppointmentTable rows={upcoming} empty="אין עוד תורים ביומן." />
      </Stack>
    </Stack>
  );
}
