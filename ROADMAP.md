# Roadmap

**Status:** Draft for founder review. The phases set an order of work, not dates.

The goal is version 1.0: the template and packages meet the [product success criteria](PRODUCT_SPEC.md#success-criteria). The current phase adds a check on the quality of the default app **before** a developer customizes it.

## Phase 1: Definition (complete)

- [x] Draft the product specification, the [domain model](DOMAIN_MODEL.md) and the [architecture](ARCHITECTURE.md).
- [x] Answer the questions needed to start implementation. Defer npm release naming to Phase 5.
- [x] Record the [architecture decisions](ARCHITECTURE.md#decisions).
- [x] Merge the restart into `main`, replacing the earlier implementation.

**Done when:** the restart is on `main` and no open question blocks Phase 2.

## Phase 2: First working slice (complete)

Build one path through every layer before widening anything.

- [x] Set up the workspace, TypeScript, tests, the lint check for the layer rule, and CI.
- [x] Build `template` in the reference's layout, with its folders, file naming, dependency injection and sign-in. The code is written for this project, because the reference has no licence.
- [x] Create `core` and `postgres` with only what one path needs: a guest customer picks a service, a staff member and a time, and books.
- [x] Protect that path against double booking in the database.
- [x] Deploy the template to Vercel with a Neon database.

**Done when:** a guest completes a booking on a live URL, the test for two simultaneous bookings passes, and the lint check rejects a change that breaks the layer rule.

All three conditions are met. A guest booking was completed on 10 December 2026 at <https://barber-shop-template-eight.vercel.app>, a deployment of the template with the sample business. The other two conditions run in CI.

## Phase 3: Full baseline (complete)

- [x] Customers: accounts, viewing, rescheduling and cancelling appointments, guest links.
- [x] Staff: business setup, services, staff members, service assignments, working hours, time off and closures.
- [x] Staff: the schedule view, phone and walk-in bookings, rescheduling, cancelling and recording attendance.
- [x] Owner: giving and removing staff access.
- [x] Sign-in: limit repeated failed attempts.
- [x] An automated test that completes a booking in a browser.

**Done when:** every item under [What a delivered app does](PRODUCT_SPEC.md#what-a-delivered-app-does) works in the template's default UI and has automated tests.

## Phase 4: UI package and theme (complete)

- [x] Move the reusable components from the template into [`ui`](packages/ui/README.md).
- [x] Define the theme properties and ship a default theme in `template/app/globals.css`.
- [x] Make all component text replaceable.
- [x] Check every component with a keyboard and a screen reader.

**Done when:** changing the theme file alone rebrands the template, and replacing one component with a custom one leaves the others working.

Browser tests verify that theme tokens change both template and package styles, and that a native select can replace the service picker. The component fixture was also checked in Chromium with the Orca screen reader, including availability and error announcements, the schedule list, and appointment details.

## Phase 5: Delivery

**Status: Complete.**

- [x] Publish Rails 0.1.0 to npm: [`@clearweb/rails`](https://www.npmjs.com/package/@clearweb/rails/v/0.1.0), [`@clearweb/rails-postgres`](https://www.npmjs.com/package/@clearweb/rails-postgres/v/0.1.0), and [`@clearweb/rails-ui`](https://www.npmjs.com/package/@clearweb/rails-ui/v/0.1.0).
- [x] Create a project from the template with `create-next-app --example`, outside this repository. Typecheck, lint, and the unit tests passed against the published packages.
- [x] Push that project to its own private repository: <https://github.com/imriShCodeArt/rails-demo>.
- [x] Build the setup command and write the [deployment guide for Vercel and Neon](DELIVERY.md).
- [x] Time a deployment from an empty folder to a live URL.
- [x] Release a package fix and upgrade an already deployed app to it.

On 13 December 2026, a fresh [standalone scaffold](https://github.com/imriShCodeArt/rails-timed) went live at <https://rails-timed.vercel.app> and confirmed a guest booking in [6 minutes 42 seconds](https://github.com/imriShCodeArt/barber-shop/issues/92#issuecomment-7671355443).

The same app received the booking button accessibility fix in [`@clearweb/rails-ui` 0.1.1](https://www.npmjs.com/package/@clearweb/rails-ui/v/0.1.1) through an [upgrade that changed only `package.json` and `package-lock.json`](https://github.com/imriShCodeArt/rails-timed/commit/f8a5e3a916e10d911c5db7ae246fc19786ac6925). The [live check](https://github.com/imriShCodeArt/barber-shop/issues/92#issuecomment-7671534341) confirmed the fix, the original booking, unchanged light and dark styling, and a new guest booking.

**Done when:** a new project reaches a live URL within the deployment target, and an existing app receives a package fix through a version upgrade alone.

## Phase 6: UI foundation and template experience

**Status: Complete.** The founder approved implementation on 13 December 2026 and clarified that the customer experience must begin as a complete business website. · [Phase tracker](https://github.com/imriShCodeArt/barber-shop/issues/99) · [UI specification](UI_SPEC.md)

Phase 4 proved individual components can be themed and replaced. Phase 5 proved a developer can deliver and upgrade an app. Now make a freshly configured app ready for customers and staff without first redesigning it.

Start by designing the booking screen and a busy staff day together at phone and desktop sizes. Use those examples to identify what belongs in the package before proposing new public APIs.

- [x] [Expand the UI package](https://github.com/imriShCodeArt/barber-shop/issues/79). Establish the visual system and reusable patterns for navigation, forms, feedback, booking and management. Document composition, accessible behaviour, theming, copy and replacement.
- [x] [Build the default layouts](https://github.com/imriShCodeArt/barber-shop/issues/78). Use those patterns throughout the template, including sign-in and setup. Give customers and staff distinct navigation and one consistent visual identity.
- [x] [Complete the customer journey](https://github.com/imriShCodeArt/barber-shop/issues/101). Cover service discovery, guided selection, editable review, confirmation, account and guest self-service, including recovery when a time is taken.
- [x] [Complete the management workspace](https://github.com/imriShCodeArt/barber-shop/issues/100). Make the day schedule the starting point for routine actions. Organize business settings, hours, exceptions and owner access around staff tasks.
- [x] [Make the default customer area a complete business website](https://github.com/imriShCodeArt/barber-shop/issues/104). Land on a useful homepage with service discovery and free navigation; keep booking as a distinct customer choice rather than the whole website.
- [x] Add Hebrew-first RTL internationalisation. Hebrew (`he-IL`) is the default locale with right-to-left layout. English (`en-GB`) is available via a cookie-only locale switcher. All customer, authentication, appointment, staff and server-action surfaces are translated. The root `<html>` element carries `lang` and `dir` from the cookie on every render. Unit tests cover the message catalogs and format helpers; end-to-end tests cover the Hebrew default, the locale switcher and the full English booking flow.
- [x] [Verify a fresh standalone app](https://github.com/imriShCodeArt/barber-shop/issues/102). Run the [experience checks](UI_SPEC.md#acceptance-checks) on the defaults, then verify rebranding, copy overrides and replacing a component. Recheck deployment and upgrade compatibility.

On 13 December 2026 a fresh scaffold installed `@clearweb/rails-ui` 0.2.0 from the registry. In Chrome, keyboard-only input completed a Hebrew guest booking and reached the staff actions. NVDA 2026.3.2 announced those actions, including reschedule, cancel, completed and no-show. A fresh deployment confirmed a guest booking at <https://rails-phase6-timed.vercel.app> in under 5 minutes. Its database is an unclaimed Neon project that expires after 72 hours unless claimed. The already deployed app at <https://rails-timed.vercel.app> received 0.2.0 in [a commit that changed only `package.json` and `package-lock.json`](https://github.com/imriShCodeArt/rails-timed/commit/088fdfb).

**Done when:** the unmodified scaffold passes the customer, staff and owner walkthroughs on phone and desktop after business setup alone. Record visual, accessibility and workflow results, fix blocking problems and demonstrate customization through documented public interfaces.

<a id="ui-template-rollout"></a>

## Phase 6A: Selectable UI templates (proposed)

The [product proposal](PRODUCT_SPEC.md#ui-template-selection-proposed) uses the same scaffold for all businesses. The work below follows the Phase 6 baseline. Its standalone release and experience review remain open.

- [ ] **Selection and three previews.** After owner activation, offer Solo Practice, Team Studio and Front Desk. Give each generic example content, customer and staff previews, and a clear description of its fit and completion status. Persist the selection and apply it to the live website and workspace. Verify that every option can complete a baseline booking from configured data.
- [ ] **Complete Team Studio first.** Use a fictional three-barber shop to develop both booking entry points, the filtered team agenda and appointment management. Run the [template acceptance checks](UI_SPEC.md#template-acceptance-checks) in a fresh standalone app, including customization and replacement. Use the complete Team Studio experience for the first barber shop delivery once verified.
- [ ] **Complete Solo Practice.** Verify the single-provider path, the personal agenda and continued booking when another eligible provider is configured.
- [ ] **Complete Front Desk.** Verify earliest openings with named providers, a busy 25-provider day and reception bookings. Repeat the standalone review for each remaining template before marking it complete.

**Done when** all three choices deliver their documented customer and staff journeys after setup, the existing deployment target is met, and a developer can replace a component or an entire presentation flow while preserving booking rules.

<a id="phase-6-first-delivered-apps"></a>

## Phase 7: First delivered apps

**Planned sequence:** use the verified Phase 6 baseline for [both live deliveries](https://github.com/imriShCodeArt/barber-shop/issues/37). Under the [proposed rollout](#ui-template-rollout), pilot Team Studio after its standalone review, then use a verified template that fits the second business.

- [ ] Deliver a first app for a barber shop. [Observe customers and staff](https://github.com/imriShCodeArt/barber-shop/issues/36) completing routine tasks without coaching.
- [ ] Deliver a [second app](https://github.com/imriShCodeArt/barber-shop/issues/38) for a different kind of business. Rebrand one through its theme alone and replace at least one `ui` component in the other.
- [ ] [Compare the two deliveries](https://github.com/imriShCodeArt/barber-shop/issues/39) with the default app. Record what changed, how much work it took and where people needed help. Fix shared defects in the appropriate package or template; keep client-specific changes in the delivered app.

**Done when:** customers and staff can complete their tasks in both live apps, neither delivery required a change to package source code, and all [success criteria](PRODUCT_SPEC.md#success-criteria) are met. The founder decides when to release 1.0.

## After 1.0

Candidates come from the [out of scope](PRODUCT_SPEC.md#out-of-scope-for-the-first-version) list in the specification. Which one comes first depends on what the first clients ask for.

## Earlier work

Before the restart, this repository held an earlier implementation with tests for availability, double-booking protection, booking and access. Its last commit is [`9bae72b`](https://github.com/imriShCodeArt/barber-shop/tree/9bae72b8c5b6939cb276d301db60a47f60062b56). Reuse its rules and tests where they fit the new structure. Do not carry over its package layout.
