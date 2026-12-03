import { TeamGrid } from "@barbershop/sections";
import { PageContainer } from "@barbershop/ui";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { businessProfile } from "@/config/business";
import { features } from "@/config/features";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "אודות" };

export default async function AboutPage() {
  const shop = await loadShop();

  return (
    <>
      <PageContainer width="md">
        <Stack spacing={2}>
          <Typography variant="overline" color="primary">
            המספרה
          </Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: "2.8rem", md: "4.2rem" } }}>
            {businessProfile.name}
          </Typography>
          {businessProfile.about.map((paragraph) => (
            <Typography key={paragraph} color="text.secondary" sx={{ fontSize: 18 }}>
              {paragraph}
            </Typography>
          ))}
        </Stack>
      </PageContainer>
      {features.team ? <TeamGrid members={shop.employees} /> : null}
    </>
  );
}
