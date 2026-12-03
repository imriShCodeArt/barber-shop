import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { hasPermission } from "@barbershop/auth";
import { Flash } from "@/components/Flash";
import { saveSettingsAction } from "@/lib/admin-actions";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "הגדרות" };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();
  if (!session || !hasPermission(session.role, "settings:write")) redirect("/admin?denied=1");
  const params = await searchParams;
  const shop = await loadShop();
  const policy = shop.business.policy;

  return (
    <Stack component="form" action={saveSettingsAction} spacing={2} sx={{ maxWidth: 640 }}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        הגדרות
      </Typography>
      <Flash message={params.error} />
      <TextField name="phone" label="טלפון" defaultValue={shop.business.phone ?? ""} />
      <TextField name="email" label="אימייל" defaultValue={shop.business.email ?? ""} slotProps={{ htmlInput: { dir: "ltr" } }} />
      <TextField name="address" label="כתובת" defaultValue={shop.business.address ?? ""} />
      <TextField name="minimumNoticeMinutes" label="הודעה מראש בדקות" type="number" defaultValue={policy.minimumNoticeMinutes} />
      <TextField
        name="cancellationNoticeMinutes"
        label="חלון ביטול בדקות"
        type="number"
        defaultValue={policy.cancellationNoticeMinutes}
      />
      <TextField name="slotIntervalMinutes" label="מרווח בין שעות" type="number" defaultValue={policy.slotIntervalMinutes} />
      <TextField name="maxAdvanceDays" label="חלון הזמנות בימים" type="number" defaultValue={policy.maxAdvanceDays} />
      <TextField name="bufferMinutes" label="חיץ אחרי תור בדקות" type="number" defaultValue={policy.bufferMinutes} />
      <TextField
        name="reminderLeadMinutes"
        label="תזכורת לפני התור בדקות"
        type="number"
        defaultValue={policy.reminderLeadMinutes}
      />
      <Typography color="text.secondary">
        אישורי תור, תזכורות וביטולים נשמרים על התור. אם הוגדר EMAIL_WEBHOOK_URL הם נשלחים גם לשם. תשלום באתר לא שומר
        פרטי כרטיס; בלי ספק סליקה מחובר נרשם תשלום דרך שער ההדגמה.
      </Typography>
      <Button type="submit" variant="contained" sx={{ alignSelf: "flex-start" }}>
        שמירה
      </Button>
    </Stack>
  );
}
