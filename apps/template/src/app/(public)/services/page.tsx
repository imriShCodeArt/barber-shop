import { ServiceMenu } from "@barbershop/sections";
import type { Metadata } from "next";
import { loadShop } from "@/lib/shop";

export const metadata: Metadata = { title: "שירותים" };

export default async function ServicesPage() {
  const shop = await loadShop();
  return (
    <ServiceMenu
      title="שירותים"
      intro="המחיר והמשך מופיעים לפני האישור. תוספות נבחרות בזמן קביעת התור."
      services={[
        ...shop.services,
        ...shop.addons.map((addon) => ({
          name: addon.name,
          description: addon.description ?? "תוספת לתור",
          durationMinutes: addon.durationMinutes,
          priceCents: addon.priceCents,
        })),
      ]}
    />
  );
}
