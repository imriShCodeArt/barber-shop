"use client";

import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import NextLink from "next/link";
import type { ContactDetails, NavItem } from "../types";

export function SiteFooter({
  name,
  details,
  items,
  legal = [],
}: {
  name: string;
  details: ContactDetails;
  items: NavItem[];
  legal?: NavItem[];
}) {
  return (
    <Box component="footer" sx={{ bgcolor: "text.primary", color: "background.default", mt: "auto" }}>
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Box
          sx={{
            display: "grid",
            gap: 4,
            gridTemplateColumns: {
              xs: "1fr",
              md: legal.length > 0 ? "1.4fr 1fr 1fr 1fr" : "1.4fr 1fr 1fr",
            },
          }}
        >
          <Stack spacing={1.5}>
            <Typography variant="h4">{name}</Typography>
            <Typography sx={{ maxWidth: 360, opacity: 0.75 }}>
              התורים נשמרים לדקה. אם כיסא פנוי, אפשר גם להיכנס.
            </Typography>
          </Stack>
          <Stack spacing={0.75}>
            <Typography variant="overline">ביקור</Typography>
            <Typography>{details.address}</Typography>
            <Typography>
              <Box component="bdi" dir="ltr">
                {details.phone}
              </Box>
            </Typography>
            <Typography>
              <Box component="bdi" dir="ltr">
                {details.email}
              </Box>
            </Typography>
          </Stack>
          <Stack spacing={0.5}>
            <Typography variant="overline">עוד</Typography>
            {items.map((item) => (
              <Link
                key={item.href}
                component={NextLink}
                href={item.href}
                color="inherit"
                underline="hover"
              >
                {item.label}
              </Link>
            ))}
          </Stack>
          {legal.length > 0 ? (
            <Stack spacing={0.5}>
              <Typography variant="overline">מידע</Typography>
              {legal.map((item) => (
                <Link
                  key={item.href}
                  component={NextLink}
                  href={item.href}
                  color="inherit"
                  underline="hover"
                >
                  {item.label}
                </Link>
              ))}
            </Stack>
          ) : null}
        </Box>
      </Container>
    </Box>
  );
}
