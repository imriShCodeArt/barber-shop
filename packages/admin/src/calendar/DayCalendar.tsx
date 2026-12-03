"use client";

import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { AppointmentTable } from "../appointments/AppointmentTable";
import type { AppointmentRow } from "../types";

export function DayCalendar({
  label,
  dates,
  rows,
}: {
  label: string;
  dates: Array<{ href: string; label: string; active: boolean }>;
  rows: AppointmentRow[];
}) {
  return (
    <Stack spacing={3}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {label}
      </Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
        {dates.map((date) => (
          <Button
            key={date.href}
            component={Link}
            href={date.href}
            variant={date.active ? "contained" : "outlined"}
            color={date.active ? "primary" : "inherit"}
            sx={{ borderColor: "divider" }}
          >
            {date.label}
          </Button>
        ))}
      </Stack>
      <AppointmentTable rows={rows} empty="הכיסא פנוי כל היום." />
    </Stack>
  );
}
