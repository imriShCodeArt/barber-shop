"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import type { HeroContent } from "../types";

export function HeroSplit(content: HeroContent & { panelLabel?: string }) {
  return (
    <Box component="section" sx={{ bgcolor: "background.default" }}>
      <Container maxWidth="lg" disableGutters={false} sx={{ py: { xs: 4, md: 8 } }}>
        <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1.1fr 0.9fr" } }}>
          <Stack spacing={2.5} sx={{ justifyContent: "center", py: { md: 4 } }}>
            {content.eyebrow ? <Typography variant="overline">{content.eyebrow}</Typography> : null}
            <Typography variant="h1" sx={{ fontSize: { xs: "3rem", md: "5rem" } }}>
              {content.title}
            </Typography>
            <Typography color="text.secondary" sx={{ fontSize: 18, maxWidth: 460 }}>
              {content.subtitle}
            </Typography>
            <Stack direction="row" spacing={1.5}>
              <Button component={Link} href={content.primaryAction.href} variant="contained">
                {content.primaryAction.label}
              </Button>
              {content.secondaryAction ? (
                <Button component={Link} href={content.secondaryAction.href} variant="text">
                  {content.secondaryAction.label}
                </Button>
              ) : null}
            </Stack>
          </Stack>
          <Box
            sx={{
              minHeight: 360,
              bgcolor: "text.primary",
              color: "background.default",
              display: "flex",
              alignItems: "flex-end",
              p: 4,
            }}
          >
            <Typography variant="h3">{content.panelLabel ?? "נכנסים, או קובעים תור."}</Typography>
          </Box>
        </Box>
      </Container>
    </Box>
  );
}
