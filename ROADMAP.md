# Roadmap

**Status:** Draft for founder review. The phases set an order of work, not dates.

The goal is version 1.0: the template and packages meet all five [success criteria](PRODUCT_SPEC.md#success-criteria) in the product specification.

## Phase 1: Definition (current)

- [x] Draft the product specification.
- [ ] Draft and accept the [domain model](DOMAIN_MODEL.md) and the [architecture](ARCHITECTURE.md).
- [ ] Answer the [open questions](PRODUCT_SPEC.md#open-questions) in the specification.
- [ ] Answer the [proposed decisions](ARCHITECTURE.md#proposed-decisions) in the architecture.

**Done when:** the founder has accepted all three documents and no open question blocks Phase 2.

## Phase 2: First working slice

Build one path through every layer before widening anything.

- [ ] Set up the workspace, TypeScript, tests, the lint check for the layer rule, and CI.
- [ ] Create `core`, `postgres` and `template` with only what one path needs: a guest customer picks a service, a staff member and a time, and books.
- [ ] Protect that path against double booking in the database.
- [ ] Deploy the template to a real host with a real database.

**Done when:** a guest completes a booking on a live URL, the test for two simultaneous bookings passes, and the lint check rejects a change that breaks the layer rule.

## Phase 3: Full baseline

- [ ] Customers: accounts, viewing, rescheduling and cancelling appointments, guest links.
- [ ] Staff: business setup, services, staff members, service assignments, working hours, time off and closures.
- [ ] Staff: the schedule view, phone and walk-in bookings, rescheduling, cancelling and recording attendance.
- [ ] Owner: giving and removing staff access.

**Done when:** every item under [What a delivered app does](PRODUCT_SPEC.md#what-a-delivered-app-does) works in the template's default UI and has automated tests.

## Phase 4: UI package and theme

- [ ] Move the reusable components from the template into `ui`.
- [ ] Define the theme properties and ship a default theme in the template.
- [ ] Make all component text replaceable.
- [ ] Check every component with a keyboard and a screen reader.

**Done when:** changing the theme file alone rebrands the template, and replacing one component with a custom one leaves the others working.

## Phase 5: Delivery

- [ ] Publish the packages.
- [ ] Build the command that creates a new project from the template.
- [ ] Build the setup command and write the deployment guide.
- [ ] Time a deployment from an empty folder to a live URL.
- [ ] Release a package fix and upgrade an already deployed app to it.

**Done when:** a new project reaches a live URL within the deployment target, and an existing app receives a package fix through a version upgrade alone.

## Phase 6: First delivered apps

- [ ] Deliver a first app for a barber shop.
- [ ] Deliver a second app for a different kind of business. Rebrand one of the two through its theme alone, and replace at least one `ui` component in the other.
- [ ] Fix what these deliveries expose in the packages, not in the delivered apps.

**Done when:** both apps are live, neither required a change to package source code, and all five success criteria are met. This is version 1.0.

## After 1.0

Candidates come from the [out of scope](PRODUCT_SPEC.md#out-of-scope-for-the-first-version) list in the specification. Which one comes first depends on what the first clients ask for.

## Earlier work

The `main` branch holds an earlier implementation with tests for availability, double-booking protection, booking and access. Reuse its rules and tests where they fit the new structure. Do not carry over its package layout.
