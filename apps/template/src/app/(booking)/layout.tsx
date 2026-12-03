import { SiteHeader } from "@barbershop/sections";
import Box from "@mui/material/Box";
import type { ReactNode } from "react";
import { businessProfile } from "@/config/business";

export default function BookingLayout({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader
        name={businessProfile.name}
        items={[{ href: "/", label: "חזרה למספרה" }]}
        showBooking={false}
      />
      <Box component="main" sx={{ flex: 1 }}>
        {children}
      </Box>
    </Box>
  );
}
