import { EmptyState } from '@clearweb/rails-ui';
import Link from 'next/link';

import { CustomerShell } from '@/app/_components/app-shell';
import { Button } from '@/app/_components/ui/button';
import type { Messages } from '@/app/_lib/i18n';
import { formatDuration, formatPrice } from '@/app/format';
import type { Locale } from '@/config';
import type { UiTemplateId } from '@/src/entities/models/presentation';
import type { BookingOptionsView } from '@/src/interface-adapters/controllers/booking/get-booking-options.controller';

type Service = NonNullable<BookingOptionsView>['services'][number];

function people(options: BookingOptionsView) {
  const names = new Map<string, string>();
  for (const service of options.services) {
    for (const member of service.staffMembers)
      names.set(member.id, member.name);
  }
  return [...names].map(([id, name]) => ({ id, name }));
}

function ServiceList({
  services,
  currency,
  locale,
  m,
  duration,
}: {
  services: Service[];
  currency: string;
  locale: Locale;
  m: Messages['home'];
  duration: Messages['format']['duration'];
}) {
  return (
    <ul className="website-service-grid">
      {services.map((service) => (
        <li key={service.id}>
          <article className="website-service-card">
            <div>
              <h3>{service.name}</h3>
              <p>{m.servicesSection.teamCount(service.staffMembers.length)}</p>
            </div>
            <dl>
              <div>
                <dt>{m.servicesSection.duration}</dt>
                <dd>{formatDuration(service.durationMinutes, duration)}</dd>
              </div>
              <div>
                <dt>{m.servicesSection.price}</dt>
                <dd>{formatPrice(service.priceMinor, currency, locale)}</dd>
              </div>
            </dl>
            <Link href={`/book?service=${encodeURIComponent(service.id)}`}>
              {m.servicesSection.bookService(service.name)}
            </Link>
          </article>
        </li>
      ))}
    </ul>
  );
}

export function TemplateHome({
  template,
  locale,
  m,
  options,
  accountEmail,
}: {
  template: UiTemplateId;
  locale: Locale;
  m: Messages;
  options: BookingOptionsView | undefined;
  accountEmail: string | undefined;
}) {
  const home = m.home;
  const businessName = options?.businessName ?? 'Appointment booking';
  const canBook = Boolean(options?.services.length);
  const providers = options ? people(options) : [];
  const layout = home.layouts;
  const hero =
    template === 'solo-practice'
      ? providers.length === 1
        ? layout.solo.hero(providers[0]!.name)
        : layout.solo.heroSeveral(businessName)
      : template === 'team-studio'
        ? layout.team.hero
        : layout.desk.hero;
  const description = options
    ? template === 'solo-practice'
      ? layout.solo.description(businessName)
      : template === 'team-studio'
        ? layout.team.description(businessName)
        : layout.desk.description(businessName)
    : home.heroDescriptionNotReady;

  const services = options ? (
    options.services.length === 0 ? (
      <EmptyState
        title={home.servicesSection.empty.title}
        description={home.servicesSection.empty.description}
      />
    ) : (
      <ServiceList
        services={options.services}
        currency={options.currency}
        locale={locale}
        m={home}
        duration={m.format.duration}
      />
    )
  ) : (
    <EmptyState
      title={home.servicesSection.notReady.title}
      description={home.servicesSection.notReady.description}
      action={
        <Button asChild variant="outline">
          <Link href="/sign-in">{home.servicesSection.notReady.action}</Link>
        </Button>
      }
    />
  );

  return (
    <CustomerShell
      businessName={businessName}
      current="home"
      signedIn={Boolean(accountEmail)}
      m={m}
    >
      <section className="website-hero" aria-labelledby="homepage-title">
        <div className="website-hero-copy">
          <p className="app-eyebrow">
            {template === 'solo-practice'
              ? layout.solo.eyebrow
              : template === 'team-studio'
                ? layout.team.eyebrow
                : layout.desk.eyebrow}
          </p>
          <h1 id="homepage-title">{hero}</h1>
          <p>{description}</p>
          {template === 'solo-practice' && providers.length > 1 && (
            <p>{layout.solo.several}</p>
          )}
          <div className="website-actions">
            {canBook ? (
              <Button asChild>
                <Link href="/book">{home.bookCta}</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/sign-in">{home.staffSignIn}</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="#services">{home.exploreServices}</Link>
            </Button>
          </div>
        </div>
        {template === 'team-studio' ? (
          <aside
            className="website-hero-card"
            aria-label={layout.team.practitioners}
          >
            <p className="app-eyebrow">{layout.team.practitioners}</p>
            {providers.length === 0 ? (
              <p>{home.servicesSection.empty.description}</p>
            ) : (
              <ul className="grid gap-2">
                {providers.map((provider) => (
                  <li key={provider.id}>
                    {canBook ? (
                      <Link
                        href={`/book?provider=${encodeURIComponent(provider.id)}`}
                      >
                        {layout.team.bookWith(provider.name)}
                      </Link>
                    ) : (
                      provider.name
                    )}
                  </li>
                ))}
              </ul>
            )}
          </aside>
        ) : template === 'solo-practice' ? (
          <aside
            className="website-hero-card"
            aria-label={layout.solo.practitioners}
          >
            <p className="app-eyebrow">{layout.solo.practitioners}</p>
            {providers.length === 0 ? (
              <p>{home.servicesSection.empty.description}</p>
            ) : (
              <ul className="grid gap-2">
                {providers.map((provider) => (
                  <li key={provider.id}>
                    <strong>{provider.name}</strong>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        ) : (
          <aside
            className="website-hero-card"
            aria-label={home.servicesSection.title}
          >
            <p className="app-eyebrow">{home.servicesSection.eyebrow}</p>
            <div>
              <strong>{options?.services.length ?? 0}</strong>
              <span>
                {home.planCard.servicesAvailable(options?.services.length ?? 0)}
              </span>
            </div>
          </aside>
        )}
      </section>

      <section
        className="website-section"
        id="services"
        aria-labelledby="services-title"
      >
        <div className="website-section-heading">
          <p className="app-eyebrow">{home.servicesSection.eyebrow}</p>
          <h2 id="services-title">{home.servicesSection.title}</h2>
          <p>{home.servicesSection.subtitle}</p>
        </div>
        {services}
      </section>
    </CustomerShell>
  );
}
