"use client";

import { ShopMark, useIsCompact } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { NavItem } from "../types";

export function SiteHeader({
  name,
  items,
  bookingHref = "/book",
  bookingLabel = "קביעת תור",
  showBooking = true,
}: {
  name: string;
  items: NavItem[];
  bookingHref?: string;
  bookingLabel?: string;
  showBooking?: boolean;
}) {
  const pathname = usePathname();
  const compact = useIsCompact();
  const [open, setOpen] = useState(false);

  return (
    <Box
      component="header"
      sx={{
        position: "sticky",
        top: 0,
        zIndex: 20,
        bgcolor: "text.primary",
        color: "background.default",
        borderBottom: "1px solid rgba(243, 238, 230, 0.12)",
      }}
    >
      <Container maxWidth="lg" sx={{ display: "flex", alignItems: "center", minHeight: 76, gap: 3 }}>
        <Box
          component={Link}
          href="/"
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.25,
            color: "inherit",
            textDecoration: "none",
            fontFamily: "var(--font-display), serif",
            fontSize: { xs: 18, md: 22 },
            letterSpacing: 0,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          <ShopMark />
          {name}
        </Box>
        {compact ? <Box sx={{ flex: 1 }} /> : null}
        {!compact ? (
          <Stack direction="row" spacing={0.5} sx={{ flex: 1 }}>
            {items.map((item) => {
              const active = pathname === item.href;
              return (
                <Button
                  key={item.href}
                  component={Link}
                  href={item.href}
                  color="inherit"
                  sx={{ opacity: active ? 1 : 0.72, fontWeight: active ? 700 : 500, whiteSpace: "nowrap", flexShrink: 0 }}
                >
                  {item.label}
                </Button>
              );
            })}
          </Stack>
        ) : null}
        {showBooking ? (
          <Button component={Link} href={bookingHref} variant="contained" color="primary">
            {bookingLabel}
          </Button>
        ) : null}
        {compact ? (
          <IconButton
            aria-label={open ? "סגירת תפריט" : "פתיחת תפריט"}
            onClick={() => setOpen((value) => !value)}
            sx={{ color: "inherit" }}
          >
            <Box sx={{ width: 18, height: 12, display: "grid", gap: "5px" }}>
              <Box sx={{ height: 1.5, bgcolor: "currentColor" }} />
              <Box sx={{ height: 1.5, bgcolor: "currentColor" }} />
            </Box>
          </IconButton>
        ) : null}
      </Container>
      {compact && open ? (
        <Stack sx={{ px: 2, pb: 2 }}>
          {items.map((item) => (
            <Button
              key={item.href}
              component={Link}
              href={item.href}
              color="inherit"
              onClick={() => setOpen(false)}
              sx={{ justifyContent: "flex-start" }}
            >
              {item.label}
            </Button>
          ))}
        </Stack>
      ) : null}
    </Box>
  );
}
