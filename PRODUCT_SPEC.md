# Product Specification

**Status:** Draft for founder review. The founder accepted the broader UI foundation, default experience and sixth success criterion for [Phase 6](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#phase-6-ui-foundation-and-template-experience) on 13 December 2026.

## Purpose

This project exists to deliver professional web apps for appointment-based businesses quickly. A developer starts from the template, configures the business and deploys in a few minutes. Customers should be able to book and manage a visit, and staff should be able to run a working day, before the developer changes a single screen. Customization is for the client's identity and workflow.

The project produces two things:

- **A Next.js template** that demonstrates a complete customer experience and management workspace.
- **npm packages** for the shared appointment logic and a reusable React UI foundation. They come pre-installed in the template.

Both are open source under the Apache License 2.0, and neither requires a paid service.

## Terms

| Term | Meaning |
| --- | --- |
| Developer | The person or agency delivering an app to a client business. The founder is the first one. |
| Business | The client: a barber shop, clinic, studio or any other business that takes appointments. |
| Delivered app | One app created from the template for one business, with its own deployment and data. |
| Customer | A person who books an appointment with the business. |
| Staff | People who work at the business. A staff member can perform services, sign in to manage the schedule, or both. The owner is the staff member with full access. |

## The template

The template is a Next.js project that follows the structure and rules of [nikolovlazar/nextjs-clean-architecture](https://github.com/nikolovlazar/nextjs-clean-architecture), called the reference below. Every delivered app is a repository laid out like the reference.

| Layer | Folder | Holds |
| --- | --- | --- |
| Frameworks and drivers | `app` | Pages, components, styles, server actions and route handlers |
| Interface adapters | `src/interface-adapters` | Controllers: authentication checks, input validation, and shaping results for the UI |
| Application | `src/application` | Use cases, and the interfaces for repositories and services |
| Entities | `src/entities` | Models and errors |
| Infrastructure | `src/infrastructure` | Implementations of repositories and services |
| Dependency injection | `di` | Wiring of implementations to interfaces |

Requirements:

1. Layers depend only on layers further in. The UI calls controllers and never calls use cases, repositories or services directly.
2. A lint check enforces that rule. It runs locally and in the template's CI.
3. A new project created from the template runs as a complete business website and booking app before any code is changed.
4. The template ships a default UI that covers every capability in [What a delivered app does](#what-a-delivered-app-does).
5. Each delivered app is its own repository, created from the template with one command. Changes made for one client do not affect another.
6. The template keeps the reference's folder layout, file naming and tools. [ARCHITECTURE.md](ARCHITECTURE.md#decisions) lists each difference and the reason for it.
7. Sign-in lives in the template, as in the reference, so a delivered app can change how people sign in. What a signed-in person may do is decided by the packages.

### Default experience

The template is the working example of the UI package. A developer should not have to assemble a website, navigation system, or forms, or supply marketing content to make a generated app usable and visually finished.

1. Customers land on a business homepage before the booking workflow. They can understand what the business offers, browse services and useful guidance, navigate the site and choose when to start booking. The website needs no logo, photographs, testimonials, contact details or content-management setup.
2. Customers can compare services, see progress and edit choices before committing. Confirmation leads directly to managing the visit. Guest and account paths are both complete.
3. Staff start from the day's schedule and can handle a booking without losing the selected day or staff filter. Settings and owner access have distinct, discoverable destinations.
4. The app uses one visual language across the website, booking, account, sign-in, setup and management. Layout and information density suit the task and screen size. The current location, primary action and way back are clear.
5. Every workflow handles relevant loading, empty, validation, pending, success, conflict and failure states. People can recover without re-entering unrelated information.

The [UI specification](UI_SPEC.md) defines the interaction, visual and accessibility checks. It does not change [what a delivered app does](#what-a-delivered-app-does) or the [domain rules](DOMAIN_MODEL.md).

### UI template selection (proposed)

A developer creates one Next.js project with the existing scaffold command. A **UI template** is a starting combination of customer website and staff workspace inside that project. After the first owner activates their account, they can preview the choices, select one for the business and open the configured website. The choice applies to the whole business and survives a new session or deployment. Existing deliveries and setup files continue to work.

Offer Solo Practice for a practitioner running their own diary, Team Studio for customers who choose among providers, and Front Desk for businesses coordinating availability across a roster. Explain the choice in terms of how people book and who manages the schedule. Headcount is a guide. Every choice includes the working booking and management baseline after business setup, even while a specialized layout is in preview. A ready website needs no source edits or marketing assets. Accepting appointments still requires an offered service, an eligible provider and available hours.

Develop Team Studio first. The [UI specification](UI_SPEC.md#ui-template-previews) defines each preview and its full experience. The [original rollout sequence](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#ui-template-rollout) distinguishes the common baseline from the work remaining for each template.

## The packages

Template code is copied into each project, so it drifts and cannot be fixed centrally. Packages are versioned, so a fix reaches every delivered app through an upgrade. Everything that should stay identical across delivered apps therefore belongs in packages.

There are two kinds of package: logic packages, which hold the appointment rules, and one optional UI package for customer and management interfaces.

Requirements for all packages:

1. The template has the packages installed and wired in. A new project needs no extra installation step.
2. Packages follow semantic versioning. A delivered app takes a fix by upgrading the package version, without copying the template again.
3. Each package documents its public API. Delivered apps use only that API.
4. The packages are published publicly on npm.

### Logic packages

1. The logic packages hold the appointment rules: services, staff, working hours, availability, booking, rescheduling, cancellation and access control.
2. They contain no pages, components or styling, and do not depend on React, Next.js or the UI package.
3. A delivered app cannot switch off a booking rule by changing its UI. The logic packages enforce the rules for every call.

### UI package

The UI package supplies styled, composable parts that are useful across appointment businesses. The template owns the pages that arrange them. The [package guide](packages/ui/README.md) describes what ships today.

1. It provides at least: service selection, staff selection, a date and time-slot picker, the booking form, and the staff schedule view.
2. The template's default UI is built from these components.
3. Components ship styled. Each delivered app supplies a theme that sets colours, fonts, spacing and corner shapes, and the components follow it.
4. The template includes a default theme, so a new project looks finished before the developer writes one.
5. All visible text in a component can be replaced by the delivered app.
6. Using the package is optional. A developer can build their own UI instead: replace any single component, or remove the package entirely, and the logic packages keep working.
7. Components contain no booking rules and do not reach the database or the logic packages. They receive data and actions from the page that uses them.
8. Every component works with a keyboard and a screen reader.

The Phase 6 expansion provides a consistent set of layout and navigation elements, form controls, feedback and confirmation patterns, and richer booking and schedule components. A developer can use them together or independently. Each pattern documents its states, accessible behaviour, copy and theme options, and the template shows how to compose it. The [required coverage](UI_SPEC.md#reusable-ui-foundation) describes the experience; the [package guide](packages/ui/README.md) lists the public exports.

How the logic packages are split, and which layers each one covers, is decided in `ARCHITECTURE.md`.

## Deployment in minutes

A developer must be able to stand up a new delivered app, or redeploy an existing one, in a few minutes.

Requirements:

1. One documented procedure takes a new project from the template to a live URL. The target is under 10 minutes, not counting the time to create hosting or database accounts.
2. The procedure is documented first for Vercel, which hosts the app, and Neon, which hosts the database. Other hosts for Next.js and PostgreSQL can be used but are not documented yet.
3. Everything that differs per business is configuration: business name, time zone, currency, services, staff and working hours. None of it requires a code change.
4. Secrets and connection settings come from environment variables. The repository contains none.
5. Database setup and migrations run as part of the procedure, with no manual SQL.
6. Redeploying after a change is one command or one push.
7. Each delivered app has its own database and its own user accounts. Delivered apps share no data.

## UI customization

The `app` layer belongs to the delivered app. The developer can restyle it, rearrange it or replace it entirely.

Requirements:

1. Branding, layout, copy, components and page flow can all be changed without editing a package.
2. Changing the theme is enough to rebrand an app that keeps the UI package components.
3. A UI package component that does not fit can be swapped for the app's own component without affecting the others.
4. The developer can hide a capability from the UI or present it differently.
5. A UI change cannot break a booking rule, because the UI reaches the rules only through controllers.
6. Upgrading a package does not overwrite UI code in the delivered app.

## What a delivered app does

This is the baseline that every new project has on day one.

**Customers can:**

- Browse a business homepage, navigate to services and account access, and choose when to begin booking.
- See the services on offer, with price and duration.
- Choose a staff member who performs the service and see that person's free times.
- Book an appointment, as a guest or with an account.
- View, reschedule or cancel their own upcoming appointments.
- Save a guest appointment to an account by confirming with its private link. A matching email or phone number does not reveal or transfer a visit.

**Staff can:**

- Set up the business: name, time zone, currency and booking policy.
- Manage services, staff members, and which staff member performs which service.
- Set weekly working hours, breaks, days off and closures.
- See the schedule by day and by staff member.
- Add bookings for phone and walk-in customers.
- Reschedule or cancel an appointment, and record whether the customer attended.
- Give other staff access and take it away (owner only).

**Rules that always hold:**

- A staff member cannot be booked for two overlapping appointments, including when two customers book at the same moment.
- An appointment fits inside the staff member's working hours and outside closures.
- Times are shown and stored according to the business's time zone.
- Customers see only their own appointments. Staff see only their own business.
- A matching email or phone number does not attach a guest appointment to an account. Saving it requires that appointment's private link and does not change its agreed terms or status.
- Changing a service's price or duration does not change appointments that are already booked.

## Out of scope for the first version

Payments, reminders and other notifications, multiple locations, appointments that need several staff members, shared resources such as rooms or equipment, recurring appointments, waitlists, loyalty and marketing features, and analytics.

A hosted service where many businesses share one deployment is also out of scope. Each business gets its own delivered app.

## Success criteria

1. A developer following the documented procedure takes a new project from the template to a live URL, and a customer completes a booking there, within the deployment target.
2. Two delivered apps for different businesses look and flow differently. One is rebranded through its theme alone; the other replaces at least one UI package component with its own. Neither required a change to package source code.
3. A fix released in a package reaches an existing delivered app through a version upgrade alone.
4. The lint check rejects a change that breaks the layer rule.
5. Automated tests cover the rules that always hold, including two simultaneous bookings for the same staff member and time.
6. A developer configures a fresh standalone app without source edits, extra UI setup or custom assets. Customers, staff and owners can complete the [default experience checks](UI_SPEC.md#acceptance-checks) on phone and desktop, including recovery from mistakes and conflicts. Record the results before branding or component replacement.

## Phase 5 release naming

The founder's naming direction for [Phase 5](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#phase-5-delivery) is Rails from [Clear Web IL](https://github.com/Clear-Web-IL), with `@clearweb/rails` as the primary package name. The founder registers the `@clearweb` scope on npm before publication.
