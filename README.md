# Template and packages for appointment-based web apps

This branch is a directory skeleton. Each source directory has a readme and a placeholder. The full template and packages are on [main at v0.1.2](https://github.com/imriShCodeArt/barber-shop/tree/v0.1.2). Replace a placeholder with the first real module in that directory, then delete the placeholder. `node scripts/write-skeleton.mjs` recreates a missing readme or placeholder and will not overwrite a file that is already there.

Rails by Clear Web IL helps developers deliver booking apps for barber shops, clinics, studios and other appointment businesses. Each business gets its own application, deployment and database.

It consists of:

- **A Next.js template** that follows [nikolovlazar/nextjs-clean-architecture](https://github.com/nikolovlazar/nextjs-clean-architecture). Every delivered app is a repository laid out like it.
- **npm packages**, pre-installed in the template, that hold the appointment rules and [themed React components](packages/ui/README.md) for booking and staff schedules. A fix in a package reaches every delivered app through a version upgrade.

## Status

The project was restarted in December 2026. Tag `v0.1.2` is that implementation. This branch keeps the same layout and replaces the source with placeholders.

What `v0.1.2` does:

- Visitors land on a responsive business homepage where they can browse configured services and choose when to begin booking.
- Customers can book as guests or while signed in, and view, reschedule or cancel their own upcoming appointments. Guests use the private link given at booking. A signed-in customer can save that visit to their account with the link. A matching email or phone does not.
- Staff can configure the business, edit services and hours, and manage the schedule and appointments. Owners can grant and revoke staff access.
- The database refuses overlapping bookings even when both arrive at the same moment, and setup changes do not silently displace confirmed appointments.

The [delivery guide](DELIVERY.md) covers first-time setup, standalone deployment and package upgrades using the published Rails packages. The [template guide](template/README.md) shows where to customize the app.

The Phase 2 guest-booking demo is deployed with a sample business at <https://barber-shop-template-eight.vercel.app>. It is a test deployment: its data is made up and may be reset at any time.

To run it, see [Development commands](CONTRIBUTING.md#development-commands).

An earlier implementation with a different structure is kept in the Git history. See [Earlier work](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#earlier-work) in the historical roadmap.

## Current work

The completed [UI foundation](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#phase-6-ui-foundation-and-template-experience) makes a fresh app ready to use after business setup alone. Rails UI 0.2 adds shared application structure, form controls, feedback and richer appointment views. The template composes them into a complete customer website, a guided booking journey and a schedule-first staff workspace. The [UI specification](UI_SPEC.md) explains how to verify the defaults before any client branding.

After the owner activates and signs in, the scaffold offers [Solo Practice, Team Studio and Front Desk](PRODUCT_SPEC.md#ui-template-selection-proposed). The choice is saved for that business, applied to the customer website and staff workspace, and can be changed later in staff settings. Installations with no choice keep the default website. Team Studio starts from a service or a provider, and its staff workspace opens on the shared day. Solo Practice and Front Desk still use the baseline booking flow for their specialized journeys. Horizon 1 focuses on proving Rails in two distinct production businesses; implementation work is tracked in [Project #9](https://github.com/users/imriShCodeArt/projects/9).

## Documentation

| Document | Answers |
| --- | --- |
| [Product specification](PRODUCT_SPEC.md) | What the template and packages must do, and how success is measured |
| [UI specification](UI_SPEC.md) | Customer, staff and owner journeys, visual design and acceptance checks |
| [Domain model](DOMAIN_MODEL.md) | The concepts in a booking app and the rules between them |
| [Architecture](ARCHITECTURE.md) | How the repository, packages and template are structured, and which decisions were made |
| [Roadmap](ROADMAP.md) | Strategic vision and outcome-driven horizons |
| [Project management](PROJECT_MANAGEMENT.md) | Execution workflow and task tracking |
| [Delivery guide](DELIVERY.md) | How to create, deploy, set up and upgrade a Rails app |
| [Agent guidelines](AGENTS.md) | Rules for AI-assisted contributions |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [GOVERNANCE.md](GOVERNANCE.md), the [code of conduct](CODE_OF_CONDUCT.md) and the [security policy](SECURITY.md). Work is tracked in [Project #9](https://github.com/users/imriShCodeArt/projects/9) through [issues](https://github.com/imriShCodeArt/barber-shop/issues) and ideas are discussed in [discussions](https://github.com/imriShCodeArt/barber-shop/discussions).

Licensed under the [Apache License 2.0](LICENSE).
