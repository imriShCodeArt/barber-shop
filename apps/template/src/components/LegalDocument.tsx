import { PageContainer } from "@barbershop/ui";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { LegalPage } from "@/config/legal";

export function LegalDocument({ title, paragraphs }: Pick<LegalPage, "title" | "paragraphs">) {
  return (
    <PageContainer width="md">
      <Stack spacing={2}>
        <Typography variant="overline" color="primary">
          מידע
        </Typography>
        <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.6rem" } }}>
          {title}
        </Typography>
        {paragraphs.map((paragraph) => (
          <Typography key={paragraph} color="text.secondary" sx={{ fontSize: 18 }}>
            {paragraph}
          </Typography>
        ))}
      </Stack>
    </PageContainer>
  );
}
