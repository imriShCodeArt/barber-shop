import { AdminShell } from "@barbershop/admin";
import { hasPermission } from "@barbershop/auth";
import Button from "@mui/material/Button";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { businessProfile } from "@/config/business";
import { adminNavigation } from "@/config/navigation";
import { logout } from "@/lib/auth-actions";
import { roleLabels } from "@/lib/labels";
import { getSession } from "@/lib/session";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session || session.businessId !== businessProfile.id) redirect("/login");

  const items = adminNavigation.filter((item) => {
    if (item.href === "/admin/settings") return hasPermission(session.role, "settings:write");
    if (item.href === "/admin/analytics") return hasPermission(session.role, "analytics:read");
    return true;
  });

  return (
    <AdminShell
      businessName={businessProfile.name}
      userName={session.name}
      role={roleLabels[session.role]}
      items={items}
      extra={
        <form action={logout}>
          <Button type="submit" color="inherit">
            יציאה
          </Button>
        </form>
      }
    >
      {children}
    </AdminShell>
  );
}
