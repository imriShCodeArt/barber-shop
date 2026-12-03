import type { Metadata } from "next";
import { Frank_Ruhl_Libre, Heebo } from "next/font/google";
import type { ReactNode } from "react";
import { businessProfile } from "@/config/business";
import { theme } from "@/config/theme";
import { AppProviders } from "@/providers/AppProviders";

const display = Frank_Ruhl_Libre({
  subsets: ["hebrew", "latin"],
  variable: "--font-display",
  weight: ["500", "700"],
});

const body = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-body",
  weight: ["400", "500", "600", "700"],
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: businessProfile.name,
    template: `%s · ${businessProfile.name}`,
  },
  description: businessProfile.tagline,
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir={theme.direction} className={`${display.variable} ${body.variable}`}>
      <body>
        <AppProviders tokens={theme}>{children}</AppProviders>
      </body>
    </html>
  );
}
