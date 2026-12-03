import { SiteFooter, SiteHeader } from "@barbershop/sections";
import Box from "@mui/material/Box";
import type { ReactNode } from "react";
import { businessProfile } from "@/config/business";
import { legalPages } from "@/config/legal";
import { publicNavigation } from "@/config/navigation";

export function PublicChrome({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader name={businessProfile.name} items={publicNavigation} />
      <Box component="main" sx={{ flex: 1 }}>
        {children}
      </Box>
      <SiteFooter
        name={businessProfile.name}
        items={publicNavigation}
        legal={legalPages.map((page) => ({ href: page.href, label: page.title }))}
        details={{
          address: businessProfile.address,
          phone: businessProfile.phone,
          email: businessProfile.email,
          hours: businessProfile.hours,
        }}
      />
    </Box>
  );
}
