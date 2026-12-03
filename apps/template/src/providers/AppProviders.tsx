"use client";

import { BarbershopThemeProvider, type ShopTheme } from "@barbershop/ui";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import rtlPlugin from "@mui/stylis-plugin-rtl";
import type { ReactNode } from "react";
import { prefixer } from "stylis";

export function AppProviders({ tokens, children }: { tokens: ShopTheme; children: ReactNode }) {
  const rtl = tokens.direction === "rtl";

  return (
    <AppRouterCacheProvider
      options={{
        key: rtl ? "muirtl" : "mui",
        stylisPlugins: rtl ? [prefixer, rtlPlugin] : [prefixer],
      }}
    >
      <BarbershopThemeProvider tokens={tokens}>{children}</BarbershopThemeProvider>
    </AppRouterCacheProvider>
  );
}
