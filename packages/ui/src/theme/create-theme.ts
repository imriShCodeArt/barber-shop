import { createTheme } from "@mui/material/styles";
import type { ShopTheme } from "./tokens";

export function createBarbershopTheme(tokens: ShopTheme) {
  const rtl = tokens.direction === "rtl";
  const displayTracking = rtl ? "0em" : "-0.04em";
  const displayLineHeight = rtl ? 1.2 : 0.95;

  return createTheme({
    direction: tokens.direction,
    palette: {
      mode: tokens.mode,
      primary: {
        main: tokens.accent,
        contrastText: tokens.accentContrast,
      },
      background: {
        default: tokens.background,
        paper: tokens.paper,
      },
      text: {
        primary: tokens.text,
        secondary: tokens.muted,
      },
      divider: "rgba(22, 21, 19, 0.12)",
    },
    typography: {
      fontFamily: tokens.fontFamily,
      h1: {
        fontFamily: tokens.displayFontFamily,
        fontWeight: 560,
        letterSpacing: displayTracking,
        lineHeight: displayLineHeight,
      },
      h2: {
        fontFamily: tokens.displayFontFamily,
        fontWeight: 560,
        letterSpacing: displayTracking,
        lineHeight: rtl ? 1.2 : 1,
      },
      h3: {
        fontFamily: tokens.displayFontFamily,
        fontWeight: 560,
        letterSpacing: displayTracking,
        lineHeight: rtl ? 1.25 : 1.05,
      },
      h4: {
        fontFamily: tokens.displayFontFamily,
        fontWeight: 560,
        letterSpacing: rtl ? "0em" : "-0.02em",
        lineHeight: rtl ? 1.35 : 1.2,
      },
      button: {
        fontFamily: tokens.fontFamily,
        textTransform: "none",
        fontWeight: 600,
        letterSpacing: rtl ? "0em" : "0.01em",
      },
      overline: {
        letterSpacing: rtl ? "0.04em" : "0.18em",
        fontWeight: 650,
      },
    },
    shape: {
      borderRadius: 2,
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 999,
            paddingLeft: 18,
            paddingRight: 18,
            minHeight: 42,
          },
        },
      },
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: tokens.background,
            color: tokens.text,
          },
        },
      },
    },
  });
}
