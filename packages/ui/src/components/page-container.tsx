"use client";

import Container from "@mui/material/Container";
import type { ReactNode } from "react";

export function PageContainer({
  children,
  width = "lg",
}: {
  children: ReactNode;
  width?: "md" | "lg";
}) {
  return (
    <Container maxWidth={width} sx={{ py: { xs: 6, md: 10 } }}>
      {children}
    </Container>
  );
}
