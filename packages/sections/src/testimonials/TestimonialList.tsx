"use client";

import { PageContainer } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { Testimonial } from "../types";

export function TestimonialList({ items }: { items: Testimonial[] }) {
  return (
    <PageContainer>
      <Box sx={{ display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
        {items.map((item) => (
          <Box key={item.author}>
            <Typography variant="h4" sx={{ fontSize: "1.7rem", lineHeight: 1.25 }}>
              “{item.quote}”
            </Typography>
            <Typography sx={{ mt: 2 }}>{item.author}</Typography>
            {item.detail ? <Typography color="text.secondary">{item.detail}</Typography> : null}
          </Box>
        ))}
      </Box>
    </PageContainer>
  );
}
