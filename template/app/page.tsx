import { EmptyState } from '@clearweb/rails-ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';

import { CustomerShell } from '@/app/_components/app-shell';
import { Button } from '@/app/_components/ui/button';
import {
  loadAccountEmail,
  loadBookingOptions,
} from '@/app/_lib/customer-context';
import { formatDuration, formatPrice } from '@/app/format';

export async function generateMetadata(): Promise<Metadata> {
  const options = await loadBookingOptions();
  const businessName = options?.businessName ?? 'Appointment website';
  return {
    title: businessName,
    description: options
      ? `Explore ${businessName}'s services and book an appointment online.`
      : 'Explore services and book an appointment online.',
  };
}

export default async function HomePage() {
  await connection();
  const [options, accountEmail] = await Promise.all([
    loadBookingOptions(),
    loadAccountEmail(),
  ]);
  const businessName = options?.businessName ?? 'Appointment booking';
  const canBook = Boolean(options?.services.length);

  return (
    <CustomerShell
      businessName={businessName}
      current="home"
      signedIn={Boolean(accountEmail)}
    >
      <section className="website-hero" aria-labelledby="homepage-title">
        <div className="website-hero-copy">
          <p className="app-eyebrow">Welcome to {businessName}</p>
          <h1 id="homepage-title">Your next appointment, made simple.</h1>
          <p>
            {options
              ? `Explore ${businessName}'s services, find a time that works for you and book online when you are ready.`
              : 'Explore services and book an appointment online once this business has completed setup.'}
          </p>
          <div className="website-actions">
            {canBook ? (
              <Button asChild>
                <Link href="/book">Book an appointment</Link>
              </Button>
            ) : (
              <Button asChild>
                <Link href="/sign-in">Staff sign in</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="#services">Explore services</Link>
            </Button>
          </div>
        </div>

        <aside
          className="website-hero-card"
          aria-label="Online appointment information"
        >
          <p className="app-eyebrow">Plan at your pace</p>
          <div>
            <strong>{options?.services.length ?? 0}</strong>
            <span>
              {options?.services.length === 1
                ? 'service available'
                : 'services available'}
            </span>
          </div>
          <div>
            <strong>{options?.timeZone ?? 'Local time'}</strong>
            <span>Appointment times are shown clearly before you confirm.</span>
          </div>
          <div>
            <strong>Guest or account</strong>
            <span>Book your way and manage confirmed appointments online.</span>
          </div>
        </aside>
      </section>

      <section
        className="website-section"
        id="services"
        aria-labelledby="services-title"
      >
        <div className="website-section-heading">
          <p className="app-eyebrow">Services</p>
          <h2 id="services-title">Choose what works for you</h2>
          <p>
            Compare the duration and price before entering the booking flow.
          </p>
        </div>

        {!options ? (
          <EmptyState
            title="Services are coming soon"
            description="This business has not finished publishing its online services yet."
            action={
              <Button asChild variant="outline">
                <Link href="/sign-in">Staff sign in</Link>
              </Button>
            }
          />
        ) : options.services.length === 0 ? (
          <EmptyState
            title="No services are available online"
            description="Please check again later."
          />
        ) : (
          <ul className="website-service-grid">
            {options.services.map((service) => (
              <li key={service.id}>
                <article className="website-service-card">
                  <div>
                    <h3>{service.name}</h3>
                    <p>
                      Available with {service.staffMembers.length}{' '}
                      {service.staffMembers.length === 1
                        ? 'team member'
                        : 'team members'}
                      .
                    </p>
                  </div>
                  <dl>
                    <div>
                      <dt>Duration</dt>
                      <dd>{formatDuration(service.durationMinutes)}</dd>
                    </div>
                    <div>
                      <dt>Price</dt>
                      <dd>
                        {formatPrice(service.priceMinor, options.currency)}
                      </dd>
                    </div>
                  </dl>
                  <Link
                    href={`/book?service=${encodeURIComponent(service.id)}`}
                  >
                    Book {service.name}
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
          <p className="app-eyebrow">How it works</p>
          <h2 id="how-it-works-title">A clear path from browsing to booked</h2>
          <p>
            Take your time exploring. Booking starts only when you choose it.
          </p>
        </div>
        <ol className="website-steps">
          <li>
            <span>01</span>
            <div>
              <h3>Explore the services</h3>
              <p>Compare what is available, including duration and price.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h3>Choose your appointment</h3>
              <p>Select a team member, day and available local time.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>Stay in control</h3>
              <p>
                Review before confirming, then manage your appointment online.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section className="website-cta" aria-labelledby="website-cta-title">
        <div>
          <p className="app-eyebrow">Ready when you are</p>
          <h2 id="website-cta-title">
            {canBook
              ? 'Find a time that fits your day.'
              : 'Online booking will be available soon.'}
          </h2>
          <p>
            {accountEmail
              ? 'Book another visit or return to your upcoming appointments.'
              : 'Continue as a guest, or sign in to keep future appointments together.'}
          </p>
        </div>
        <div className="website-actions">
          {canBook && (
            <Button asChild>
              <Link href="/book">Start booking</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href={accountEmail ? '/account' : '/sign-in'}>
              {accountEmail ? 'View appointments' : 'Sign in'}
            </Link>
          </Button>
        </div>
      </section>
    </CustomerShell>
  );
}
