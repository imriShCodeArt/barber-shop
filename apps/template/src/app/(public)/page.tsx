import { BookingBand, HeroFullscreen, ServiceMenu, TeamGrid, TestimonialList } from "@barbershop/sections";
import { businessProfile } from "@/config/business";
import { features } from "@/config/features";
import { loadShop } from "@/lib/shop";

export default async function HomePage() {
  const shop = await loadShop();

  return (
    <>
      <HeroFullscreen
        eyebrow={businessProfile.name}
        title={businessProfile.heroTitle}
        subtitle={businessProfile.heroSubtitle}
        primaryAction={{ href: "/book", label: "קביעת תור" }}
        secondaryAction={{ href: "/services", label: "לתפריט" }}
      />
      {features.services ? (
        <ServiceMenu intro="השעה נשמרת. המחיר הוא המחיר." services={shop.services} />
      ) : null}
      {features.team ? (
        <TeamGrid members={shop.employees} intro="אפשר לבקש כיסא, או לקחת מי שפנוי." />
      ) : null}
      {features.testimonials ? <TestimonialList items={businessProfile.testimonials} /> : null}
      {features.onlineBooking ? (
        <BookingBand
          href="/book"
          title="שמרו את הכיסא."
          body="בחרו שירות, ספר ושעה. הגלימה כבר מחכה."
        />
      ) : null}
    </>
  );
}
