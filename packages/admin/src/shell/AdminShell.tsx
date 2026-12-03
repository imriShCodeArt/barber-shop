"use client";

import { useIsCompact } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { AdminNavItem } from "../types";

function isActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({
  businessName,
  userName,
  role,
  items,
  extra,
  children,
}: {
  businessName: string;
  userName: string;
  role: string;
  items: AdminNavItem[];
  extra?: ReactNode;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const compact = useIsCompact();

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", flexDirection: compact ? "column" : "row" }}>
      <Box
        component="nav"
        sx={{
          width: compact ? "auto" : 250,
          flexShrink: 0,
          bgcolor: "text.primary",
          color: "background.default",
          px: 2,
          py: 3,
        }}
      >
        <Typography variant="h4">{businessName}</Typography>
        <Typography sx={{ opacity: 0.7, mb: 2 }}>
          {userName} · {role}
        </Typography>
        <Stack direction={compact ? "row" : "column"} spacing={0.5} sx={{ overflow: "auto" }}>
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Button
                key={item.href}
                component={Link}
                href={item.href}
                color="inherit"
                sx={{
                  justifyContent: compact ? "center" : "flex-start",
                  whiteSpace: "nowrap",
                  bgcolor: active ? "rgba(243, 238, 230, 0.12)" : "transparent",
                }}
              >
                {item.label}
              </Button>
            );
          })}
        </Stack>
        {extra ? <Box sx={{ mt: 2 }}>{extra}</Box> : null}
      </Box>
      <Box component="main" sx={{ flex: 1, p: { xs: 2, md: 4 }, minWidth: 0 }}>
        {children}
      </Box>
    </Box>
  );
}
