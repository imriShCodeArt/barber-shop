"use client";

import { PageContainer } from "@barbershop/ui";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { TeamMember } from "../types";

export function TeamGrid({
  title = "הכיסאות",
  intro,
  members,
}: {
  title?: string;
  intro?: string;
  members: TeamMember[];
}) {
  return (
    <Box sx={{ bgcolor: "background.paper" }}>
      <PageContainer>
        <Stack spacing={1} sx={{ mb: 4, maxWidth: 560 }}>
          <Typography variant="overline" color="primary">
            הספרים
          </Typography>
          <Typography variant="h2" sx={{ fontSize: { xs: "2.6rem", md: "4rem" } }}>
            {title}
          </Typography>
          {intro ? <Typography color="text.secondary">{intro}</Typography> : null}
        </Stack>
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" } }}>
          {members.map((member) => (
            <Box key={member.name} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 2 }}>
              <Typography variant="h4">{member.name}</Typography>
              {member.title ? (
                <Typography color="primary" sx={{ mt: 0.5 }}>
                  {member.title}
                </Typography>
              ) : null}
              {member.bio ? (
                <Typography color="text.secondary" sx={{ mt: 1.5 }}>
                  {member.bio}
                </Typography>
              ) : null}
            </Box>
          ))}
        </Box>
      </PageContainer>
    </Box>
  );
}
