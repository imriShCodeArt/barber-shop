"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import type { HeroContent } from "../types";

export function HeroCentered(content: HeroContent) {
  return (
    <Box component="section" sx={{ py: { xs: 8, md: 14 } }}>
      <Container maxWidth="md">
        <Stack spacing={2.5} sx={{ textAlign: "center", alignItems: "center" }}>
          {content.eyebrow ? <Typography variant="overline">{content.eyebrow}</Typography> : null}
          <Typography variant="h1" sx={{ fontSize: { xs: "3rem", md: "5.4rem" } }}>
            {content.title}
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: 18, maxWidth: 520 }}>
            {content.subtitle}
          </Typography>
          <Stack direction="row" spacing={1.5}>
            <Button component={Link} href={content.primaryAction.href} variant="contained">
              {content.primaryAction.label}
            </Button>
            {content.secondaryAction ? (
              <Button component={Link} href={content.secondaryAction.href}>
                {content.secondaryAction.label}
              </Button>
            ) : null}
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
