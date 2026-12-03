import { SiteHeader } from "@barbershop/sections";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { businessProfile } from "@/config/business";
import { login } from "@/lib/auth-actions";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "כניסת צוות" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (session) redirect("/admin");
  const params = await searchParams;

  return (
    <Box sx={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <SiteHeader name={businessProfile.name} items={[{ href: "/", label: "חזרה למספרה" }]} showBooking={false} />
      <Box sx={{ maxWidth: 460, mx: "auto", px: 2, py: { xs: 5, md: 8 }, width: "100%" }}>
        <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" }, mb: 2 }}>
          כניסת צוות
        </Typography>
        {params.error ? (
          <Typography color="error" sx={{ mb: 2 }}>
            האימייל או הסיסמה לא נכונים.
          </Typography>
        ) : null}
        <Stack component="form" action={login} spacing={2}>
          <TextField name="email" type="email" label="אימייל" required slotProps={{ htmlInput: { dir: "ltr" } }} />
          <TextField name="password" type="password" label="סיסמה" required slotProps={{ htmlInput: { dir: "ltr" } }} />
          <Button type="submit" variant="contained">
            כניסה
          </Button>
        </Stack>
        <Typography color="text.secondary" sx={{ mt: 3 }}>
          חשבונות לדוגמה: hello@northline.example / northline · manager@northline.example / manager ·
          maya@northline.example / staff
        </Typography>
      </Box>
    </Box>
  );
}
