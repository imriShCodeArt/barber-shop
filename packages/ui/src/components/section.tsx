"use client";

import Box from "@mui/material/Box";
import type { ReactNode } from "react";

export function Section({
  children,
  invert = false,
  id,
}: {
  children: ReactNode;
  invert?: boolean;
  id?: string;
}) {
  return (
    <Box
      id={id}
      component="section"
      sx={{
        bgcolor: invert ? "text.primary" : "transparent",
        color: invert ? "background.default" : "text.primary",
      }}
    >
      {children}
    </Box>
  );
}
