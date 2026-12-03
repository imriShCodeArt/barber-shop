import type { Metadata } from "next";
import { LegalDocument } from "@/components/LegalDocument";
import { legalPage } from "@/config/legal";

const page = legalPage("/cookies-policy");

export const metadata: Metadata = { title: page.title };

export default function CookiesPolicyPage() {
  return <LegalDocument title={page.title} paragraphs={page.paragraphs} />;
}
