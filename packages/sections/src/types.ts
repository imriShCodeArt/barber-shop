export interface NavItem {
  href: string;
  label: string;
}

export interface HeroAction {
  href: string;
  label: string;
}

export interface HeroContent {
  eyebrow?: string;
  title: string;
  subtitle: string;
  primaryAction: HeroAction;
  secondaryAction?: HeroAction;
}

export interface ServiceItem {
  name: string;
  description?: string | null;
  durationMinutes: number;
  priceCents: number;
}

export interface GalleryItem {
  title: string;
  caption: string;
}

export interface TeamMember {
  name: string;
  title?: string | null;
  bio?: string | null;
}

export interface Testimonial {
  quote: string;
  author: string;
  detail?: string;
}

export interface HoursRow {
  days: string;
  hours: string;
}

export interface ContactDetails {
  address: string;
  phone: string;
  email: string;
  hours: HoursRow[];
}
