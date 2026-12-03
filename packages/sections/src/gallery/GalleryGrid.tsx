"use client";

import { PageContainer } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { GalleryItem } from "../types";

const tones = ["#1b1916", "#3d2b22", "#6e4b34", "#231f1c", "#8a6244", "#141311"];

export function GalleryGrid({
  title = "עבודות אחרונות",
  items,
}: {
  title?: string;
  items: GalleryItem[];
}) {
  return (
    <PageContainer>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.6rem", md: "4rem" }, mb: 4 }}>
        {title}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gap: 1.5,
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" },
        }}
      >
        {items.map((item, index) => (
          <Box
            key={item.title}
            sx={{
              minHeight: 240,
              p: 3,
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              color: "#f3eee6",
              bgcolor: tones[index % tones.length],
            }}
          >
            <Typography variant="h4">{item.title}</Typography>
            <Typography sx={{ opacity: 0.75 }}>{item.caption}</Typography>
          </Box>
        ))}
      </Box>
    </PageContainer>
  );
}
