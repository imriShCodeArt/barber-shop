"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { BarStat, Stat } from "../types";

export function AnalyticsPanel({
  title,
  stats,
  bars,
}: {
  title: string;
  stats: Stat[];
  bars: BarStat[];
}) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));

  return (
    <Stack spacing={4}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {title}
      </Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" } }}>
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
        {bars.map((bar) => (
          <Box key={bar.label}>
            <Box sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
              <Typography>{bar.label}</Typography>
              <Typography color="text.secondary">{bar.display}</Typography>
            </Box>
            <Box sx={{ height: 8, bgcolor: "divider" }}>
              <Box sx={{ height: "100%", width: `${(bar.value / max) * 100}%`, bgcolor: "primary.main" }} />
            </Box>
          </Box>
        ))}
      </Stack>
    </Stack>
  );
}
