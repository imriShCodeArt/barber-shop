# Template and packages for appointment-based web apps

Rails by Clear Web IL helps developers deliver booking apps for barber shops, clinics, studios and other appointment businesses. Each business gets its own application, deployment and database.

It consists of:

- **A Next.js template** that follows [nikolovlazar/nextjs-clean-architecture](https://github.com/nikolovlazar/nextjs-clean-architecture). Every delivered app is a repository laid out like it.
- **npm packages**, pre-installed in the template, that hold the appointment rules and [themed React components](packages/ui/README.md) for booking and staff schedules. A fix in a package reaches every delivered app through a version upgrade.

## Status

The project was restarted in December 2026. The Rails template implements the booking baseline and themed UI in the [roadmap](ROADMAP.md).

What works today:

- Visitors land on a responsive business homepage where they can browse configured services and choose when to begin booking.
- Customers can book as guests or while signed in, and view, reschedule or cancel their own upcoming appointments. Guests use the private link given at booking.
- Staff can configure the business, edit services and hours, and manage the schedule and appointments. Owners can grant and revoke staff access.
- The database refuses overlapping bookings even when both arrive at the same moment, and setup changes do not silently displace confirmed appointments.

The [delivery guide](DELIVERY.md) covers first-time setup, standalone deployment and package upgrades using the published Rails packages. The [template guide](template/README.md) shows where to customize the app.

The Phase 2 guest-booking demo is deployed with a sample business at <https://barber-shop-template-eight.vercel.app>. It is a test deployment: its data is made up and may be reset at any time.

To run it, see [Development commands](CONTRIBUTING.md#development-commands).

An earlier implementation with a different structure is kept in the Git history. See [Earlier work](ROADMAP.md#earlier-work) in the roadmap.

## Current work

[Phase 6](ROADMAP.md#phase-6-ui-foundation-and-template-experience) makes a fresh app ready to use after business setup alone. Rails UI 0.2 adds shared application structure, form controls, feedback and richer appointment views. The template composes them into a complete customer website, a guided booking journey and a schedule-first staff workspace. The [UI specification](UI_SPEC.md) explains how to verify the defaults before any client branding.

The [proposed UI template rollout](ROADMAP.md#ui-template-rollout) adds an owner choice after scaffolding and activation. It starts with previews for Solo Practice, Team Studio and Front Desk, then develops Team Studio first. The current scaffold delivers the default website described above.

## Documentation

| Document | Answers |
| --- | --- |
| [Product specification](PRODUCT_SPEC.md) | What the template and packages must do, and how success is measured |
| [UI specification](UI_SPEC.md) | Customer, staff and owner journeys, visual design and acceptance checks |
| [Domain model](DOMAIN_MODEL.md) | The concepts in a booking app and the rules between them |
| [Architecture](ARCHITECTURE.md) | How the repository, packages and template are structured, and which decisions were made |
| [Roadmap](ROADMAP.md) | The order of work up to version 1.0 |
| [Delivery guide](DELIVERY.md) | How to create, deploy, set up and upgrade a Rails app |
| [Agent guidelines](AGENTS.md) | Rules for AI-assisted contributions |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md), the [code of conduct](CODE_OF_CONDUCT.md) and the [security policy](SECURITY.md). Work is tracked in [issues](https://github.com/imriShCodeArt/barber-shop/issues) and ideas are discussed in [discussions](https://github.com/imriShCodeArt/barber-shop/discussions).

Licensed under the [Apache License 2.0](LICENSE).
