"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Field } from "../types";

export function SettingsPanel({ title, fields }: { title: string; fields: Field[] }) {
  return (
    <Stack spacing={3}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        {title}
      </Typography>
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {fields.map((field) => (
          <Box key={field.label} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1.5 }}>
            <Typography variant="overline" color="text.secondary">
              {field.label}
            </Typography>
            <Typography>
              <Box component="bdi" dir={/[\u0590-\u05FF]/.test(field.value) ? "rtl" : "ltr"}>
                {field.value}
              </Box>
            </Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}
