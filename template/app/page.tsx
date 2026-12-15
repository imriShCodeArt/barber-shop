import { EmptyState } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { TemplateHome } from '@/app/_components/template-home';
import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { CustomerShell } from '@/app/_components/app-shell';
import { getInjection } from '@/di/container';
import { Button } from '@/app/_components/ui/button';
import {
  loadAccountEmail,
  loadBookingOptions,
} from '@/app/_lib/customer-context';
import { formatDuration, formatPrice } from '@/app/format';

export async function generateMetadata(): Promise<Metadata> {
  const [locale, options] = await Promise.all([
    getLocale(),
    loadBookingOptions(),
  ]);
  const m = getMessages(locale);
  const businessName = options?.businessName ?? m.meta.defaultTitle;
  return {
    title: businessName,
    description: options
      ? m.home.heroDescription(businessName)
      : m.meta.description,
  };
}

export default async function HomePage() {
  await connection();
  const [locale, options, accountEmail, template] = await Promise.all([
    getLocale(),
    loadBookingOptions(),
    loadAccountEmail(),
    getInjection('IPresentationController').current(),
  ]);
  const m = getMessages(locale);
  const businessName = options?.businessName ?? 'Appointment booking';
  const canBook = Boolean(options?.services.length);

  if (template) {
    return (
      <TemplateHome
        template={template}
        locale={locale}
        m={m}
        options={options}
        accountEmail={accountEmail}
      />
    );
  }

  return (
    <CustomerShell
      businessName={businessName}
      current="home"
      signedIn={Boolean(accountEmail)}
      m={m}
    >
      <section className="website-hero" aria-labelledby="homepage-title">
        <div className="website-hero-copy">
          <p className="app-eyebrow">{m.home.eyebrow(businessName)}</p>
          <h1 id="homepage-title">{m.home.hero}</h1>
          <p>
            {options
              ? m.home.heroDescription(businessName)
              : m.home.heroDescriptionNotReady}
          </p>
          <div className="website-actions">
            {canBook ? (
              <Button asChild>
                <Link href="/book">{m.home.bookCta}</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/sign-in">{m.home.staffSignIn}</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="#services">{m.home.exploreServices}</Link>
            </Button>
          </div>
        </div>

        <aside
          className="website-hero-card"
          aria-label={m.home.planCard.eyebrow}
        >
          <p className="app-eyebrow">{m.home.planCard.eyebrow}</p>
          <div>
            <strong>{options?.services.length ?? 0}</strong>
            <span>
              {m.home.planCard.servicesAvailable(options?.services.length ?? 0)}
            </span>
          </div>
          <div>
            <strong>{options?.timeZone ?? m.home.planCard.localTime}</strong>
            <span>{m.home.planCard.bookingTimes}</span>
          </div>
          <div>
            <strong>{m.home.planCard.guestOrAccount}</strong>
            <span>{m.home.planCard.guestOrAccountDesc}</span>
          </div>
        </aside>
      </section>

      <section
        className="website-section"
        id="services"
        aria-labelledby="services-title"
      >
        <div className="website-section-heading">
          <p className="app-eyebrow">{m.home.servicesSection.eyebrow}</p>
          <h2 id="services-title">{m.home.servicesSection.title}</h2>
          <p>{m.home.servicesSection.subtitle}</p>
        </div>

        {!options ? (
          <EmptyState
            title={m.home.servicesSection.notReady.title}
            description={m.home.servicesSection.notReady.description}
            action={
              <Button asChild variant="outline">
                <Link href="/sign-in">
                  {m.home.servicesSection.notReady.action}
                </Link>
              </Button>
            }
          />
        ) : options.services.length === 0 ? (
          <EmptyState
            title={m.home.servicesSection.empty.title}
            description={m.home.servicesSection.empty.description}
          />
        ) : (
          <ul className="website-service-grid">
            {options.services.map((service) => (
              <li key={service.id}>
                <article className="website-service-card">
                  <div>
                    <h3>{service.name}</h3>
                    <p>
                      {m.home.servicesSection.teamCount(
                        service.staffMembers.length,
                      )}
                    </p>
                  </div>
                  <dl>
                    <div>
                      <dt>{m.home.servicesSection.duration}</dt>
                      <dd>
                        {formatDuration(
                          service.durationMinutes,
                          m.format.duration,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>{m.home.servicesSection.price}</dt>
                      <dd>
                        {formatPrice(
                          service.priceMinor,
                          options.currency,
                          locale,
                        )}
                      </dd>
                    </div>
                  </dl>
                  <Link
                    href={`/book?service=${encodeURIComponent(service.id)}`}
                  >
                    {m.home.servicesSection.bookService(service.name)}
                  </Link>
                </article>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="website-section website-section-muted"
        id="how-it-works"
        aria-labelledby="how-it-works-title"
      >
        <div className="website-section-heading">
          <p className="app-eyebrow">{m.home.howItWorks.eyebrow}</p>
          <h2 id="how-it-works-title">{m.home.howItWorks.title}</h2>
          <p>{m.home.howItWorks.subtitle}</p>
        </div>
        <ol className="website-steps">
          {m.home.howItWorks.steps.map((step) => (
            <li key={step.num}>
              <span>{step.num}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="website-cta" aria-labelledby="website-cta-title">
        <div>
          <p className="app-eyebrow">{m.home.cta.eyebrow}</p>
          <h2 id="website-cta-title">
            {canBook ? m.home.cta.titleReady : m.home.cta.titleNotReady}
          </h2>
          <p>{accountEmail ? m.home.cta.descAccount : m.home.cta.descGuest}</p>
        </div>
        <div className="website-actions">
          {canBook && (
            <Button asChild>
              <Link href="/book">{m.home.cta.startBooking}</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href={accountEmail ? '/account' : '/sign-in'}>
              {accountEmail ? m.home.cta.viewAppointments : m.home.cta.signIn}
            </Link>
          </Button>
        </div>
      </section>
    </CustomerShell>
  );
}
