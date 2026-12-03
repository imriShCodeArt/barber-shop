"use client";

import CssBaseline from "@mui/material/CssBaseline";
import GlobalStyles from "@mui/material/GlobalStyles";
import { ThemeProvider } from "@mui/material/styles";
import { useMemo, type ReactNode } from "react";
import { createBarbershopTheme } from "../theme/create-theme";
import type { ShopTheme } from "../theme/tokens";

export function BarbershopThemeProvider({
  tokens,
  children,
}: {
  tokens: ShopTheme;
  children: ReactNode;
}) {
  const theme = useMemo(() => createBarbershopTheme(tokens), [tokens]);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <GlobalStyles
        styles={{
          body: {
            WebkitFontSmoothing: "antialiased",
            MozOsxFontSmoothing: "grayscale",
          },
        }}
      />
      {children}
    </ThemeProvider>
  );
}
