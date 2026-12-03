import { features } from "./features";

export const publicNavigation = [
  { href: "/about", label: "אודות" },
  ...(features.services ? [{ href: "/services", label: "שירותים" }] : []),
  ...(features.gallery ? [{ href: "/gallery", label: "גלריה" }] : []),
  ...(features.contact ? [{ href: "/contact", label: "צור קשר" }] : []),
];

export const adminNavigation = [
  { href: "/admin", label: "לוח בקרה" },
  { href: "/admin/calendar", label: "יומן" },
  { href: "/admin/appointments", label: "תורים" },
  { href: "/admin/waitlist", label: "המתנה" },
  { href: "/admin/customers", label: "לקוחות" },
  { href: "/admin/employees", label: "צוות" },
  { href: "/admin/services", label: "שירותים" },
  { href: "/admin/settings", label: "הגדרות" },
  { href: "/admin/analytics", label: "נתונים" },
];
