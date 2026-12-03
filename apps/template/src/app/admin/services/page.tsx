import { hasPermission } from "@barbershop/auth";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { Metadata } from "next";
import { Flash } from "@/components/Flash";
import { OfferForm } from "@/components/OfferForm";
import { saveAddonAction, saveServiceAction } from "@/lib/admin-actions";
import { getSession } from "@/lib/session";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "שירותים" };

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const canEdit = session ? hasPermission(session.role, "services:write") : false;
  const shop = await loadShop({ includeInactive: true });

  return (
    <Stack spacing={3} sx={{ maxWidth: 720 }}>
      <Typography variant="h2" sx={{ fontSize: { xs: "2.4rem", md: "3.4rem" } }}>
        שירותים
      </Typography>
      <Flash message={params.error} />
      {canEdit ? <OfferForm action={saveServiceAction} title="שירות חדש" /> : null}
      {shop.services.map((service) =>
        canEdit ? (
          <OfferForm key={service.id} action={saveServiceAction} title={service.name} offer={service} />
        ) : (
          <Typography key={service.id}>
            {service.name} · {service.durationMinutes} דק׳
          </Typography>
        ),
      )}
      <Typography variant="h3">תוספות</Typography>
      {canEdit ? <OfferForm action={saveAddonAction} title="תוספת חדשה" /> : null}
      {shop.addons.map((addon) =>
        canEdit ? (
          <OfferForm key={addon.id} action={saveAddonAction} title={addon.name} offer={addon} />
        ) : (
          <Typography key={addon.id}>{addon.name}</Typography>
        ),
      )}
    </Stack>
  );
}
