"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import type { HeroContent } from "../types";

export function HeroFullscreen(content: HeroContent) {
  return (
    <Box
      component="section"
      sx={{
        bgcolor: "text.primary",
        color: "background.default",
        minHeight: { xs: "auto", md: "calc(100vh - 76px)" },
        display: "flex",
        alignItems: "center",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "repeating-linear-gradient(115deg, transparent 0 18px, rgba(176, 122, 78, 0.16) 18px 20px)",
          maskImage: "linear-gradient(to inline-end, transparent, #000 55%)",
        }}
      />
      <Container maxWidth="lg" sx={{ position: "relative", py: { xs: 8, md: 12 } }}>
        <Stack spacing={3} sx={{ maxWidth: 760 }}>
          {content.eyebrow ? (
            <Typography variant="overline" sx={{ color: "primary.main" }}>
              {content.eyebrow}
            </Typography>
          ) : null}
          <Typography variant="h1" sx={{ fontSize: { xs: "3.2rem", md: "6.4rem" } }}>
            {content.title}
          </Typography>
          <Typography sx={{ maxWidth: 520, fontSize: 18, opacity: 0.78 }}>{content.subtitle}</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <Button component={Link} href={content.primaryAction.href} variant="contained" size="large">
              {content.primaryAction.label}
            </Button>
            {content.secondaryAction ? (
              <Button
                component={Link}
                href={content.secondaryAction.href}
                variant="outlined"
                color="inherit"
                size="large"
                sx={{ borderColor: "rgba(243,238,230,0.4)" }}
              >
                {content.secondaryAction.label}
              </Button>
            ) : null}
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
