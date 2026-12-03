import { ContactPanel } from "@barbershop/sections";
import type { Metadata } from "next";
import { businessProfile } from "@/config/business";

export const metadata: Metadata = { title: "צור קשר" };

export default function ContactPage() {
  return (
    <ContactPanel
      details={{
        address: businessProfile.address,
        phone: businessProfile.phone,
        email: businessProfile.email,
        hours: businessProfile.hours,
      }}
    />
  );
}
