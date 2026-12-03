import { GalleryGrid } from "@barbershop/sections";
import type { Metadata } from "next";
import { businessProfile } from "@/config/business";

export const metadata: Metadata = { title: "גלריה" };

export default function GalleryPage() {
  return <GalleryGrid items={businessProfile.gallery} />;
}
