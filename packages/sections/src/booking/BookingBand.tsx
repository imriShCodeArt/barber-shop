"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";

export function BookingBand({
  title,
  body,
  href,
  label = "קביעת תור",
}: {
  title: string;
  body: string;
  href: string;
  label?: string;
}) {
  return (
    <Box component="section" sx={{ bgcolor: "text.primary", color: "background.default" }}>
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={3}
          sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}
        >
          <Box>
            <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
              {title}
            </Typography>
            <Typography sx={{ mt: 1, opacity: 0.75, maxWidth: 520 }}>{body}</Typography>
          </Box>
          <Button component={Link} href={href} variant="contained" size="large">
            {label}
          </Button>
        </Stack>
      </Container>
    </Box>
  );
}
