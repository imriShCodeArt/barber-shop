# Architecture

**Status:** Domain, module, customization, deployment, persistence, stack and decision-log format are accepted ([issue #52](https://github.com/imriShCodeArt/barber-shop/issues/52), [issue #6](https://github.com/imriShCodeArt/barber-shop/issues/6), [issue #8](https://github.com/imriShCodeArt/barber-shop/issues/8), [issue #23](https://github.com/imriShCodeArt/barber-shop/issues/23), [issue #22](https://github.com/imriShCodeArt/barber-shop/issues/22), [issue #4](https://github.com/imriShCodeArt/barber-shop/issues/4), [issue #7](https://github.com/imriShCodeArt/barber-shop/issues/7)). The monorepo, PostgreSQL migrations, CI and a booking vertical slice are in the repository ([issue #25](https://github.com/imriShCodeArt/barber-shop/issues/25), [issue #26](https://github.com/imriShCodeArt/barber-shop/issues/26), [issue #27](https://github.com/imriShCodeArt/barber-shop/issues/27)).

## Constraints

- Reusable business logic is independent of presentation, branding and commercial services.
- Modules expose documented interfaces; apps can consume relevant modules and integrate external services without changing the core where supported.
- Preserve scheduling consistency, authorization, data integrity, accessibility, localization and privacy.
- Support independently branded reference applications and clear developer/AI-agent integration.

## Decisions to make

| Topic | Related issue | Status |
| --- | --- | --- |
| Domain boundaries and bounded contexts | [#52](https://github.com/imriShCodeArt/barber-shop/issues/52), accepted in [DOMAIN_MODEL.md](DOMAIN_MODEL.md) | Accepted |
| Module responsibilities, dependencies and public contracts | [#6](https://github.com/imriShCodeArt/barber-shop/issues/6), accepted below | Accepted |
| Customization and extension points | [#8](https://github.com/imriShCodeArt/barber-shop/issues/8), accepted below | Accepted |
| Stack, repository structure, build/test workflow | [#4](https://github.com/imriShCodeArt/barber-shop/issues/4), accepted below | Accepted |
| Persistence, concurrency and authentication integration | [#22](https://github.com/imriShCodeArt/barber-shop/issues/22), accepted below | Accepted |
| Independent deployment vs multi-tenancy | [#23](https://github.com/imriShCodeArt/barber-shop/issues/23), accepted below | Accepted |
| Architecture decision recording | [#7](https://github.com/imriShCodeArt/barber-shop/issues/7), accepted below | Accepted |

A bounded context does not decide a package, database, or HTTP API, and it does not have to become one module. Development commands and quantitative reliability/performance targets wait for Phase 3.

## Module map

Accepted in [#6](https://github.com/imriShCodeArt/barber-shop/issues/6). A module is a unit of responsibility and public contract. Packaging, repositories and transport belong to later issues. Names stay the ones in [DOMAIN_MODEL.md](DOMAIN_MODEL.md). Deferred product capabilities stay outside the core.

Presentation, branding and the commercial App Factory consume these contracts. They are not core modules and must not be required to use the open core.

| Module | Domain context | Owns | Does not own |
| --- | --- | --- | --- |
| Business configuration | Business configuration | Business identity, time zone, currency, slot interval, booking horizon | Owner grants; schedules; reservations |
| Catalog | Catalog | ServiceCategory, Service, WorkerService, effective price/duration | Worker records; agreed appointment terms |
| Workforce | Workforce | Worker display identity and active status | Login; eligibility; hours |
| Availability | Availability | WorkingSchedule, ScheduleException, BusinessClosure, effective hours, fit of an interval against supplied occupancy | Reservations; slot/horizon policy |
| Customers | Customers | Customer name/contact and verified identity association | AppointmentAccess; appointment history |
| Booking | Booking | Appointment, AppointmentRevision, AppointmentService, channel, lifecycle, current capacity-blocking interval | Hours configuration; permission rules |
| Access | Access | UserIdentity, StaffAccess, AppointmentAccess; authorization and entitlement checks | Worker eligibility; reservations |

The seven modules follow the seven accepted contexts so ownership stays aligned. They may later be grouped or split into packages without changing contracts or dependency direction ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)).

### Public contracts

Contracts are capabilities, not HTTP, RPC or storage shapes. Every protected capability requires an authorization result from Access first. Unauthorized calls must not reveal private details or whether an inaccessible appointment exists. Invalid writes change nothing of their own.

**Business configuration:** initialize a business; read identity, time zone, currency and booking policy; change slot interval and horizon prospectively; reject time-zone or currency changes once appointment history exists. Initialization does not by itself grant an owner; that grant is composed with Access.

**Catalog:** create and edit categories, services, eligibility and optional price/duration overrides; read effective terms for a worker and selected services; reject ordinary deactivation or eligibility changes when supplied future confirmed bookings would become invalid.

**Workforce:** create, edit, activate and deactivate workers; read display identity and active status; reject ordinary deactivation when supplied future confirmed bookings would become invalid.

**Availability:** configure weekly hours, exceptions and closures; calculate effective hours; answer whether a continuous service interval fits effective hours after subtracting supplied occupied intervals; list candidate starts when asked, without reserving capacity or exposing other customers; record an explicit disruption immediately; reject ordinary hours changes when supplied occupancy would no longer fit.

**Customers:** create a guest or identity-linked customer; search and correct records for authorized staff; select an existing record only when the caller does so explicitly; establish a verified identity link; never match or merge by contact.

**Booking:** quote a selection without writing a reservation; commit a booking; amend, cancel and record outcomes; return appointment details and permitted actions; list appointments the caller may see; publish current blocking intervals; list confirmed appointments whose current interval no longer fits supplied effective hours; answer whether a catalog or worker change would invalidate future confirmed bookings. Quotes and commitments ignore only the amended appointment's own current interval.

**Access:** register, authenticate, sign out and recover an account through identity ports; grant and revoke staff access without removing the last owner; authorize a business-scoped operation; establish, replace, expire and revoke appointment-scoped guest access; verify entitlement for guest recovery and customer linking through verification ports. Authentication grants no staff permission.

### Dependency direction

```mermaid
flowchart TB
  subgraph outside [Outside the open core]
    apps[Reference apps and UI]
    factory[Commercial App Factory]
  end
  subgraph core [Open core]
    booking[Booking]
    access[Access]
    customers[Customers]
    catalog[Catalog]
    workforce[Workforce]
    availability[Availability]
    business[Business configuration]
  end
  apps --> booking
  apps --> access
  apps --> customers
  apps --> catalog
  apps --> workforce
  apps --> availability
  apps --> business
  factory -.-> apps
  catalog --> business
  workforce --> business
  availability --> business
  booking --> business
  booking --> catalog
  booking --> workforce
  booking --> availability
  booking --> customers
  booking --> access
```

Rules:

1. No core module depends on presentation, branding or the App Factory.
2. Supporting modules do not depend on Booking.
3. Booking may depend on every supporting module.
4. Occupied intervals and affected-appointment lists are Booking outputs. Availability, Catalog and Workforce receive them as inputs, so those modules do not depend on Booking.
5. Access does not depend on other core modules. Other modules receive an authorization decision; they do not implement permission rules. A staff-to-worker link is an identifier, not a Workforce dependency.
6. Supporting modules may read Business configuration when they need the business time zone or currency. They do not own that policy.

An application boundary composes multi-module writes. That boundary lives in `packages/core` (`createApplicationBoundary`). It is not an eighth domain module and it does not own appointments, hours or permissions.

The public boundary assembles the workflows in [`packages/core/src/application/`](packages/core/src/application/). Accounts, business administration, catalog, and scheduling each keep their use cases and acceptance tests together. They use core ports and rules; apps still call the same public boundary.

### Cross-module coordination

- **Quote (UC-03):** Booking reads Catalog terms, Workforce activity, Business configuration policy when the grid and horizon apply, and Availability for a fit against current blocking intervals. Discovery writes nothing.
- **Commit (UC-04, UC-07):** Booking rechecks eligibility, availability, quoted terms and Access. It copies agreed terms onto an immutable revision and writes the blocking interval. Any new customer or guest grant is committed with that booking. Failure leaves no appointment, reservation, customer or grant created for the attempt. A retry of a successful booking refers to the same appointment.
- **Amend / cancel / outcome (UC-05, UC-06, UC-08):** stay in Booking. Amendments keep business and customer. Outcomes keep the reserved interval. An overrun is recorded as an Availability disruption; later bookings are not shifted.
- **Ordinary configuration:** Catalog, Workforce or Availability writes that would invalidate future confirmed bookings wait. The application boundary asks Booking which bookings would break, then allows or rejects the write.
- **Disruption (UC-02):** Availability records the unexpected absence, closure or overrun immediately and blocks new commitments in the affected intervals. Booking lists affected confirmed appointments for manual resolution. No module cancels, reassigns or reprices them.
- **Setup (UC-10):** Business configuration creates the business; Access creates the first owner grant in the same composition. Neither module leaves a usable ownerless business.
- **Access paths (UC-09, UC-12, UC-14, UC-15, UC-16):** Access authorizes; Customers owns the identity association; Booking returns permitted appointment data and lifecycle actions. Linking does not change reservations. Guest recovery replaces AppointmentAccess only.

Every operational reference stays inside one business. Persistence, isolation mechanism and concurrency control are left to [#22](https://github.com/imriShCodeArt/barber-shop/issues/22) and [#23](https://github.com/imriShCodeArt/barber-shop/issues/23), provided they can enforce these compositions atomically.

### Use-case coverage

| Use case | Responsible modules |
| --- | --- |
| UC-01 | Catalog; Access; Booking supplies any future-booking conflict list |
| UC-02 | Availability for hours and disruptions; Booking for affected appointments |
| UC-03 | Booking quote using Catalog, Workforce, Business configuration and Availability |
| UC-04 | Booking, Customers, Access |
| UC-05 | Booking using Catalog, Workforce, Business configuration, Availability and Access |
| UC-06 | Booking, Access |
| UC-07 | Booking, Customers, Access |
| UC-08 | Booking, Access |
| UC-09 | Access |
| UC-10 | Business configuration, Access |
| UC-11 | Workforce; Access; Booking supplies any future-booking conflict list |
| UC-12 | Access; Booking for details and allowed actions |
| UC-13 | Customers; Booking for permitted history; Access |
| UC-14 | Access |
| UC-15 | Access; Customers; Booking |
| UC-16 | Access; Customers |

### Ports

Required interfaces, not chosen vendors or packages. Adapter selection belongs in [#22](https://github.com/imriShCodeArt/barber-shop/issues/22). Which behavior is replaceable is defined in the customization section.

- Trusted clock for walk-in start times (Booking).
- Identity registration, authentication and account recovery (Access).
- Entitlement verification for guest recovery and customer linking (Access).
- Secure delivery of guest appointment credentials (Access).
- Persistence and a unit of work that can commit or reject a cross-module write as one result (application boundary).

The MVP needs no notification, payment or App Factory port.

### Open questions

Resolved later in this document: packaging and the application composition boundary ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4), [#25](https://github.com/imriShCodeArt/barber-shop/issues/25)); persistence and identity adapters ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)); independent deployment ([#23](https://github.com/imriShCodeArt/barber-shop/issues/23)).

### Review points

Accepted: the seven modules keep the accepted context ownership; Booking orchestrates quote and commitment rather than introducing a separate domain module; occupancy flows from Booking into Availability as an input; Access stays independent of Booking and Workforce; presentation and the App Factory stay outside the core.

## Customization and extension points

Accepted in [#8](https://github.com/imriShCodeArt/barber-shop/issues/8). Apps reuse the public contracts above. They do not fork core modules. This does not choose a stack, UI kit, identity vendor or packaging layout.

### Core behavior, configuration and customization

| Kind | Who changes it | What it includes |
| --- | --- | --- |
| Core behavior | Product change only | Invariants in [PRODUCT_SPEC.md](PRODUCT_SPEC.md) and [DOMAIN_MODEL.md](DOMAIN_MODEL.md): overlap, atomic commit and retry, amendment term rules, lifecycle, disruption without implicit cancellation, last-owner retention, business isolation, no contact matching, authorization and non-disclosure. |
| Configuration | Operators through module contracts | Business identity, time zone, currency, slot interval, horizon, catalog, workers, hours, exceptions, closures, staff grants and permission scope, customer records. Policy values apply prospectively; they do not rewrite agreed revisions. |
| Extension adapters | The app, behind a port | Clock, identity, entitlement verification, guest-credential delivery, persistence/unit of work. Same contract, replaceable implementation. |
| App-owned | The app, outside the core | Branding, layout, copy, locale presentation, which use cases the UI exposes, optional UI components. |

An app may hide a use case in its UI. The core still enforces the rule if that capability is invoked. An app may not replace a core rule with a different overlap, repricing, matching, or access-leak behavior.

Staff own-worker versus business-wide appointment permission is Access configuration, not a custom policy engine. Slot interval and booking horizon are Business configuration, not a replaceable scheduler. Worker eligibility stays Catalog data, independent of login.

### Ports and owning modules

| Port | Owning module | MVP duty | Left to later issues |
| --- | --- | --- | --- |
| Trusted clock | Booking | Walk-in start at commitment | Source of time ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)) |
| Identity | Access | Register, authenticate, sign out, recover an account | Vendor and credential format ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)) |
| Entitlement verification | Access | Guest recovery and UC-16 linking | Channel and proof mechanism ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)) |
| Guest credential delivery | Access | Hand a guest grant to an authorized channel | Delivery mechanism and expiry ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)) |
| Persistence / unit of work | Application boundary | Atomic cross-module commit or reject | Store, locking, tenancy ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22), [#23](https://github.com/imriShCodeArt/barber-shop/issues/23)) |

No core module implements a specific identity product, mail provider or database. In-process or local adapters must be enough for the core to run. Localization strings, accessibility presentation and visual design are app-owned; the core keeps unambiguous instants and business-local dates.

There is no MVP port for notifications, payments, automatic worker assignment, waitlists or the App Factory.

### Optional UI

The core has no required screens. Optional UI, if shipped later, may only call public contracts and may be omitted. Two apps can share no UI code and still share the core. Optional UI must not become the only way to reach a contract.

### Two independently branded apps

Both apps call the same Booking, Access, Catalog, Workforce, Availability, Customers and Business configuration contracts. Neither edits core source. Neither requires commercial hosting or the App Factory.

- **Barber shop reference app:** guest and registered customer booking, staff walk-ins and outcomes, its own branding and layout. Configuration holds its services, workers and hours.
- **Second reference app:** a different brand, layout and catalog. It may emphasize other surfaces (for example staff-first walk-in) and may use a different identity adapter. Guest booking remains available in the core even if this app's UI does not promote it. Its business type is chosen when that app is built, not here.

A shared customer who visits both brands has separate customer records. Cross-business dashboards stay deferred.

### Independent open core

A developer must be able to run the core with their own adapters and no App Factory, notification service or paid identity platform. Commercial services may wrap the same ports later; they are optional.

### Open questions

- Concrete credential and session encodings, expiry durations and recovery-message copy.
- Optional UI package (omit-able; not required to use `core`).
- Second reference app business type (Phase 5).
- HTTP/UI library for `apps/barber-shop`.

### Review points

Accepted: core invariants cannot be overridden by adapters; configuration uses the #6 contracts; ports sit on Access, Booking and the application boundary; UI and the App Factory stay optional; two branded apps can share the core without source changes.

## Deployment and tenancy

Accepted in [#23](https://github.com/imriShCodeArt/barber-shop/issues/23). This does not choose a host, orchestrator, database or packaging layout.

### Options

| Model | What it means | Consequences |
| --- | --- | --- |
| Independent repeating deployment | Each branded app is deployed and operated on its own. The open core runs in that instance with the app's adapters. | Matches “not a booking SaaS.” Isolation and failure stay with one operator. Two reference apps do not share a control plane. Agencies deploy per client. |
| Shared multi-tenant hosting | Several businesses, or several branded apps, share one platform: routing, identity, and usually one store. | Fits a later hosted product. Harder non-disclosure and “does this appointment exist?” leaks. Pulls the core toward commercial hosting and a global identity service. |

### Choice

Support **independent repeating deployments** for the open core and reference apps.

- Each reference app has its own deployment. The second branded app does not run inside the barber shop deployment.
- **Business remains the isolation boundary** for operational records and permissions. Every Catalog, Workforce, Availability, Customers, Booking and Access operation is scoped to one business. No cross-business scheduling, customer directory, appointment listing or dashboard.
- One instance **may** contain more than one Business (an operator with two shops). That is still one operator's deployment, not a shared SaaS. Those businesses stay isolated from each other.
- Identity realm is per deployment. The same person using two independently deployed apps has separate records. Linking customer records across deployments is out of MVP.
- Persistence ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)) should assume a single-operator store with business on every operational record. No tenant router or commercial host is required.
- Hosted multi-tenancy, a shared control plane and mandatory cloud isolation belong with the optional App Factory (Phase 8), wrapping the same contracts. They are not MVP architecture.

The open-source core must run without commercial hosting.

### Open questions

- Host, orchestrator and production TLS remain operator choices. The repo ships Compose plus a per-app build artifact, not a multi-tenant control plane.

### Review points

Accepted: repeating independent deployments are the supported MVP model; Business stays the isolation boundary; multiple businesses in one operator instance are allowed but never mixed; hosted multi-tenancy stays out of the open-core MVP.

## Persistence, concurrency and authentication

Accepted in [#22](https://github.com/imriShCodeArt/barber-shop/issues/22). This chooses integration semantics for the #8 ports. It does not choose a programming language, repository layout or HTTP API ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)).

### Persistence

**Default:** one transactional SQL store per independent deployment, used through the persistence / unit-of-work port. Every operational record carries its Business. Modules do not each own a database. Reference history is preserved; referenced rows are not hard-deleted.

| Alternative | Consequence |
| --- | --- |
| One SQL database per deployment (chosen) | One transaction can commit Booking, Customers and Access together. Business isolation is a constraint plus query scoping. Fits repeating deployments. |
| Separate store per module | Cross-module booking/guest-grant commits need distributed transactions the MVP should not require. |
| Document or event store only | Overlap exclusion, unique links and “failure changes nothing” are harder to enforce in the store. |
| Shared multi-tenant cloud database | Conflicts with accepted independent deployment. Not the open-core default. |

PostgreSQL 16 is the SQL engine ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4), [#25](https://github.com/imriShCodeArt/barber-shop/issues/25)). Same-worker occupancy uses a GiST exclusion constraint on a half-open `tstzrange`.

### Concurrency

The application boundary runs each committing use case in **one unit of work**. Commit all writes or reject all of them.

- **Same-worker conflict:** persist only the current capacity-blocking interval per appointment as a half-open range `[start, end)`. For one worker, two intervals conflict when `startA < endB` and `startB < endA`. Adjacent intervals may meet. Different workers do not conflict. Cancelled appointments drop their blocking interval; Completed, No-show and Unserved keep it.
- **Amendments:** the unit of work checks the caller’s expected revision, ignores only that appointment’s current interval, writes the new interval and appends an immutable revision. A mismatch or any check failure rolls back; the previous revision and interval remain.
- **Retries:** callers supply an idempotency key on book, amend and cancel. A repeated successful key returns the original appointment and creates no extra customer, grant or reservation. Repeated authorized cancellation of an already cancelled appointment is a no-op.
- **Races with configuration:** ordinary Catalog, Workforce or Availability writes that would invalidate future confirmed bookings, and Booking commits, run in transactions that cannot both succeed if they conflict. Disruptions persist immediately and do not rewrite existing appointments.
- **Stale cancel vs amend:** status and revision are checked together so a completed cancellation cannot be undone by an in-flight amendment.

Unauthorized reads and writes return a generic denial and must not reveal whether an inaccessible appointment exists.

### Authentication and access

Authentication is the Identity port on Access. It is not Worker eligibility and not a required commercial provider.

| Concern | Default in this deployment | Replaceable |
| --- | --- | --- |
| UserIdentity | Stored in the local identity realm (this deployment). One identity may hold StaffAccess and linked Customer records in businesses of this instance only. | Identity adapter ([#8](https://github.com/imriShCodeArt/barber-shop/issues/8)) |
| Staff | Business-scoped StaffAccess. Last owner cannot be removed. Optional worker id is a reference, not login. Sessions are re-checked after revocation. | Same port; permission rules stay core |
| Registered customer | Register, sign in, sign out, recover account through the Identity port. Authentication grants no staff permission and no access to unlinked customers. Personal history is current-business only. | Same port |
| Guest AppointmentAccess | Opaque high-entropy secret shown once; store only a hash, expiry and revoked-at. Replacement revokes the prior grant in the same unit of work. Linking a customer identity does not widen or transfer these grants. | Delivery and expiry adapter |
| Entitlement verification | Staff-assisted recovery and UC-16 linking record that proof succeeded; contact match or one appointment token is not enough. | Verification channel adapter |
| Customer link | At most one UserIdentity per Customer; reject a second identity. Repeat of the same authorized link is a no-op. No merge, no contact-only match. | Not replaceable |

Account recovery must not grant staff permissions. There is no global identity service across independent deployments. Apps may later plug in an external identity provider behind the same port; the core and reference path must run with the local adapter alone.

### Open questions

- Concrete credential and session encodings, expiry durations and recovery-message copy (adapter configuration, not product rules).

### Review points

Accepted: one transactional store per deployment is the default; overlap, revision and idempotency are enforced in the unit of work; identity stays local and optional to replace; guest grants stay hashed, expiring and independently revocable; no commercial identity or hosted database is required.

## Stack, repository layout and build/test workflow

Accepted in [#4](https://github.com/imriShCodeArt/barber-shop/issues/4). Layout, toolchain and commands are implemented in [#25](https://github.com/imriShCodeArt/barber-shop/issues/25). CI is [#26](https://github.com/imriShCodeArt/barber-shop/issues/26).

### Repository shape

| Option | Trade-off |
| --- | --- |
| Monorepo: core packages and reference apps in this repository (chosen) | One `main`, shared CI, contracts stay aligned with the barber shop app. A second app can be added as another `apps/` tree without forking core. Early MVP APIs change often; one PR can update core and the first app together. |
| Separate repositories for core and each app | Cleaner independent versioning. Costly while contracts are still forming: apps lag, CI duplicates, and “same core without source changes” is harder to prove. Better after a stable release. |

**Choice:** keep a **monorepo**. Each branded app is still an independent deployment ([#23](https://github.com/imriShCodeArt/barber-shop/issues/23)): the repo ships more than one deployable; it does not ship one shared SaaS host.

Trees:

- `packages/core` — seven modules as internal areas, public contracts, application-boundary composition and unit of work. Apps must not import module internals. Core must not depend on apps.
- `packages/adapters` — default SQL persistence, local identity, clock and guest-grant hashing. Adapters depend on `core`. Apps may replace them through the #8 ports.
- `apps/barber-shop` — first reference app: branding, UI and wiring. Depends on public `core` and chosen adapters only.
- A later `apps/<second>` — second branded app, same rule: no core source edits.
- Root docs stay where they are (`PRODUCT_SPEC.md`, `ARCHITECTURE.md`, …).

Seven bounded contexts do not become seven packages. Optional UI, if added later, is a separate omit-able package; it is not required to use `core`.

### Stack

| Choice | Alternative | Why this default |
| --- | --- | --- |
| TypeScript on Node.js 24 (current LTS) for core, adapters and apps | JVM, .NET, Go, Python | One language for library and web apps; fits agencies and AI-agent contributors; in-process use of core (the core is not an HTTP server). |
| PostgreSQL 16 as the SQL engine | SQLite, MySQL, other SQL | Exclusion/range constraints enforce same-worker `[start, end)` overlap in the store, matching [#22](https://github.com/imriShCodeArt/barber-shop/issues/22). One database per independent deployment. |
| Versioned SQL migrations as the schema source of truth | ORM-generated schema | Overlap exclusion, uniqueness and append-only revisions stay explicit. An ORM is optional for queries, not the owner of the schema. |
| npm workspaces | pnpm, polyrepo publishes only | Ships with Node.js 24; enforces app → core → nothing-from-apps. |

Apps own HTTP, routing and UI. The open core is called in-process. No mandatory cloud host, identity vendor or App Factory.

### Build and test

Commands are documented in [CONTRIBUTING.md](CONTRIBUTING.md):

- Install, typecheck, unit tests for `core`, adapter integration tests against PostgreSQL using synthetic fixtures.
- Core tests must pass without `apps/` UI and without PostgreSQL.
- CI on pull requests to `main` is `.github/workflows/ci.yml` ([#26](https://github.com/imriShCodeArt/barber-shop/issues/26)). No secrets or personal data in fixtures.
- End-to-end tests (`npm run test:e2e`) migrate, load synthetic fixtures, cover the booking path ([#27](https://github.com/imriShCodeArt/barber-shop/issues/27)), setup, staff access, catalog terms and customer account recovery ([#29](https://github.com/imriShCodeArt/barber-shop/issues/29)), schedules, exceptions, closures and overlapping occupancy ([#30](https://github.com/imriShCodeArt/barber-shop/issues/30)), sequential booking, amendments, cancellation, manual entry and linked-customer booking ([#31](https://github.com/imriShCodeArt/barber-shop/issues/31)), appointment outcomes, guest retrieval, customer management and verified guest-record linking ([#32](https://github.com/imriShCodeArt/barber-shop/issues/32)), and the accepted MVP workflows, including concurrent booking and an amendment that fails after a write ([#33](https://github.com/imriShCodeArt/barber-shop/issues/33)). Domain rules are application tests. Database files use a private schema on a database whose name includes `test`. CI fails a database step when its tests were skipped.
- Independent deployment is `npm run deploy:local` per operator instance. CI does not publish to a shared host.

### Open questions

- Published package scope/name at first release.
- Hosted target for `apps/barber-shop` (left to the operator; not required to use `core`).

### Review points

Accepted: this repository stays a monorepo; packages follow #6 dependency direction; one core package plus adapters, not one package per context; TypeScript on Node.js 24, PostgreSQL 16 and npm workspaces are the defaults; the core remains a library, not a required HTTP service.

## Decision log

Accepted in [#7](https://github.com/imriShCodeArt/barber-shop/issues/7). This confirms how architecture decisions are written. It does not choose a stack, store, host, or API.

### Recording format

Keep one log in this file. Do not add an ADR template or a `docs/adr/` directory until a decision is too large for this log.

For each significant architecture decision, add a heading `YYYY-MM-DD — Short title` (oldest first) with:

- **Status:** `Proposed`, `Accepted`, `Rejected`, or `Superseded`
- **Context:** the question and linked issue
- **Alternatives:** options that were considered
- **Choice:** what was selected
- **Consequences:** what follows, including what remains open
- **Decision:** link to the founder comment and the issue or PR that holds the text

Rules:

1. Significant architecture and domain-boundary choices belong here. Product scope stays in [PRODUCT_SPEC.md](PRODUCT_SPEC.md). Implementation details that do not change a choice do not need an entry.
2. Write the entry when the proposal is opened (`Proposed`). Change **Status** and **Decision** only after an explicit founder comment. Merging a proposal PR is not acceptance ([GOVERNANCE.md](GOVERNANCE.md)).
3. Leave previous entries in place. To change a choice, add a new entry and mark the old one `Superseded`.
4. A separate ADR file is warranted only when the trade-off needs its own document (length, diagrams, or a long supersession chain). Link that file from this log. No template is required first.

### Index of Phase 2 decisions

| Decision | Issue | Status | Where recorded |
| --- | --- | --- | --- |
| Domain boundaries and bounded contexts | [#52](https://github.com/imriShCodeArt/barber-shop/issues/52) | Accepted | Below; detail in [DOMAIN_MODEL.md](DOMAIN_MODEL.md) |
| Conceptual module map | [#6](https://github.com/imriShCodeArt/barber-shop/issues/6) | Accepted | Below |
| Customization and extension points | [#8](https://github.com/imriShCodeArt/barber-shop/issues/8) | Accepted | Below |
| Independent repeating deployment | [#23](https://github.com/imriShCodeArt/barber-shop/issues/23) | Accepted | Below |
| Persistence, concurrency and authentication | [#22](https://github.com/imriShCodeArt/barber-shop/issues/22) | Accepted | Below |
| Monorepo and TypeScript/PostgreSQL stack | [#4](https://github.com/imriShCodeArt/barber-shop/issues/4) | Accepted | Below |
| Decision recording format | [#7](https://github.com/imriShCodeArt/barber-shop/issues/7) | Accepted | Below |

### 2026-12-08 — Domain boundaries and bounded contexts

- **Status:** Accepted
- **Context:** Identify business subdomains and bounded contexts from the MVP workflows without choosing modules or a stack ([#52](https://github.com/imriShCodeArt/barber-shop/issues/52)).
- **Alternatives:** Merge Catalog with Workforce; let Availability own reservations; split Access into identity versus authorization; treat each context as a future package.
- **Choice:** Seven contexts matching the concept names: Business configuration, Catalog, Workforce, Availability, Customers, Booking (core), and Access. Occupancy is a Booking output; Availability consumes it. A context is not a package, database, or API.
- **Consequences:** Module design ([#6](https://github.com/imriShCodeArt/barber-shop/issues/6)) may follow these contexts one-to-one but is not required to. Deferred product capabilities stay outside the map. Persistence, identity vendors and deployment remain later issues.
- **Decision:** [Founder comment on #52](https://github.com/imriShCodeArt/barber-shop/issues/52#issuecomment-7516226539); boundaries recorded in [PR #53](https://github.com/imriShCodeArt/barber-shop/pull/53).

### 2026-12-08 — Conceptual module map

- **Status:** Accepted
- **Context:** Translate the accepted bounded contexts into software module responsibilities without choosing a stack or package layout ([#6](https://github.com/imriShCodeArt/barber-shop/issues/6)).
- **Alternatives:** Merge Catalog with Workforce; add a separate orchestration module; let Availability depend on Booking for occupancy.
- **Choice:** Seven modules matching the seven contexts; Booking orchestrates quote and commitment; occupancy and affected-appointment lists are Booking outputs consumed as inputs; Access stays independent of Booking and Workforce; UI and the App Factory stay outside the core.
- **Consequences:** Public contracts and dependency direction are the baseline for extension points ([#8](https://github.com/imriShCodeArt/barber-shop/issues/8)), packaging ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)), and persistence/authentication ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)). No stack, package layout, database, or HTTP API is chosen.
- **Decision:** [Founder comment on #6](https://github.com/imriShCodeArt/barber-shop/issues/6#issuecomment-7516918342); map recorded in [PR #56](https://github.com/imriShCodeArt/barber-shop/pull/56).

### 2026-12-08 — Customization and extension points

- **Status:** Accepted
- **Context:** Define what apps can customize without changing the core, using the accepted module contracts ([#8](https://github.com/imriShCodeArt/barber-shop/issues/8)).
- **Alternatives:** Allow adapters to override scheduling or access rules; require a commercial identity or UI kit; treat configuration as replaceable code rather than module-contract data.
- **Choice:** Core invariants stay fixed; configuration uses the #6 contracts; apps supply clock, identity, entitlement, guest-delivery and persistence adapters plus branding/UI. Optional UI and the App Factory are not required.
- **Consequences:** Two independently branded apps can share the core without source changes. Adapter vendors, package layout and the SQL engine remain [#4](https://github.com/imriShCodeArt/barber-shop/issues/4).
- **Decision:** [Founder comment on #8](https://github.com/imriShCodeArt/barber-shop/issues/8#issuecomment-7517202281).

### 2026-12-08 — Independent repeating deployment

- **Status:** Accepted
- **Context:** Choose whether each application is deployed independently or several businesses share a hosted platform ([#23](https://github.com/imriShCodeArt/barber-shop/issues/23)).
- **Alternatives:** Shared multi-tenant hosting as the open-core default; one business per process with no in-instance multiplicity.
- **Choice:** Independent repeating deployments; Business is the isolation boundary; one operator instance may hold several isolated businesses; hosted multi-tenancy stays with the optional App Factory.
- **Consequences:** Persistence assumes a single-operator store. No tenant router or commercial host is required. Identity realm is per deployment.
- **Decision:** [Founder comment on #23](https://github.com/imriShCodeArt/barber-shop/issues/23#issuecomment-7517413483).

### 2026-12-08 — Persistence, concurrency and authentication

- **Status:** Accepted
- **Context:** Choose persistence, concurrency and authentication integration that can enforce MVP consistency and authorization ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)).
- **Alternatives:** A store per module; document or event store only; shared multi-tenant cloud database; required commercial identity provider.
- **Choice:** One transactional SQL store per independent deployment; one unit of work per commit with overlap, revision and idempotency checks; local identity; hashed, expiring, independently revocable guest grants. No commercial identity provider is required.
- **Consequences:** PostgreSQL, versioned SQL migrations and the monorepo layout are chosen in [#4](https://github.com/imriShCodeArt/barber-shop/issues/4). Apps may replace the identity adapter; the core must run with the local adapter alone.
- **Decision:** [Founder comment on #22](https://github.com/imriShCodeArt/barber-shop/issues/22#issuecomment-7517549414).

### 2026-12-08 — Monorepo and TypeScript/PostgreSQL stack

- **Status:** Accepted
- **Context:** Choose repository structure, stack and build/test workflow for reusable core packages and branded apps ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)).
- **Alternatives:** Separate repositories; one package per bounded context; JVM/.NET/Go/Python; SQLite or ORM-owned schema.
- **Choice:** Monorepo with `packages/core`, `packages/adapters` and `apps/barber-shop`; TypeScript on Node.js; PostgreSQL; versioned SQL migrations; core as an in-process library.
- **Consequences:** Phase 3 installs the toolchain and documents commands. Apps own HTTP and UI. A second app is another `apps/` tree and a separate deployment.
- **Decision:** [Founder comment on #4](https://github.com/imriShCodeArt/barber-shop/issues/4#issuecomment-7517734712).

### 2026-12-08 — Decision recording format

- **Status:** Accepted
- **Context:** Choose a lightweight way to record architecture decisions without introducing an ADR template early ([#7](https://github.com/imriShCodeArt/barber-shop/issues/7)).
- **Alternatives:** A `docs/adr/` tree and numbered template from the start; keep decisions only in issue comments; this in-file log with optional separate ADRs later.
- **Choice:** Use the in-file log and fields above. Add a standalone ADR only when a decision warrants its own document. The format makes no technical decision.
- **Consequences:** Phase 2 choices stay traceable in one place. Contributors do not invent a template or numbering scheme. Founder comments remain the acceptance record.
- **Decision:** [Founder comment on #7](https://github.com/imriShCodeArt/barber-shop/issues/7#issuecomment-7518039530).

### 2026-12-09 — Guest booking boundary and reference app

- **Status:** Proposed
- **Context:** The browser needs to book for a guest without creating an identity or borrowing staff authorization, and verify accepted terms at commitment ([#35](https://github.com/imriShCodeArt/barber-shop/issues/35)).
- **Alternatives:** Add a guest variant to `book`; add a dedicated `bookGuest` capability. Use a separate frontend/API framework or render HTML directly in the reference app.
- **Choice:** Add `bookGuest` with a private retry token and accepted quote. Reuse the core booking transaction and serve HTML from the barber shop app using Node HTTP. Keep quote and revision checks in the core. Operators issue account-recovery codes only after independent identity verification.
- **Consequences:** Existing authenticated `book` callers remain compatible. The app owns the catalog read model, session cookies, locale formatting and rendering. The operator owns the database and HTTPS endpoint.
- **Staff schedule feedback:** Rejected schedule edits use a `ValidationError` subtype with conflicting appointment IDs and start times. Conflicts come from the same authorized, transactional fit check that rejects the edit; the app can link to those appointments without introducing a second scheduling ruleset.
- **Decision:** Implementation and remaining deployment work are tracked in [#35](https://github.com/imriShCodeArt/barber-shop/issues/35).

### 2026-12-09 — Ecosystem boundaries and Next.js composition

- **Status:** Proposed
- **Context:** [#75](https://github.com/imriShCodeArt/barber-shop/issues/75) maps the existing architecture to [Nikolov Lazar's Clean Architecture example](https://github.com/nikolovlazar/nextjs-clean-architecture/tree/bdfaf312ed47ce8dce6647009eabcb2f1b6150d3), in support of the [ecosystem characterization](https://github.com/imriShCodeArt/barber-shop/issues/74). The accepted domain and transaction decisions still govern the proposal.
- **Alternatives:** Adopt the example's directory layout and DI container verbatim; put rules and data access directly in Next.js; or retain the existing module/port structure and adopt the example's separation at the application edge. The first would change stable internals without a product need. The second would couple reuse to the framework and make it easier for handlers to bypass the existing guarantees.
- **Choice:** Propose the third option: explicit dependency injection at a server-only composition root, thin inbound controllers behind Next.js entry points, outward implementations of inward-defined ports, and an optional React package. Preserve `createApplicationBoundary` and current package consumers. Do not copy the example's ORM, authentication vendor, monitoring, savepoint behavior, or DI library.
- **Consequences:** The starter can coexist with the Node HTTP app. Its UI and infrastructure change independently of the booking rules. A new public read capability or an adapter contract change still needs explicit review and compatibility tests.
- **Decision:** Pending explicit founder acceptance in [#75](https://github.com/imriShCodeArt/barber-shop/issues/75), after first-release scope is accepted in [#74](https://github.com/imriShCodeArt/barber-shop/issues/74). No prior decision is superseded by this proposal.

#### Mapping the reference to this repository

- **Entities and use cases:** The example separates entities from use cases and injects repository/service interfaces. Here the equivalent roles already live in `packages/core/src/modules`, `application` and `ports`. Keep the seven accepted business modules and their public application boundary. Runtime support is Node, not browser/Edge: Core already uses `node:crypto` and does not depend on Next.js, React, PostgreSQL, or a concrete identity provider.
- **Inbound controllers:** The example's actions extract framework inputs and call separately tested controllers. In the starter, app-owned server entry points read session/cookie and request inputs; controllers validate input, construct the actor from trusted server context, call the public Core and map results/errors to explicit view data. Never take authenticated identity, staff grants or verified entitlement from untrusted form data. Core still makes the authorization decision for every protected capability. Keep credential handling server-only and do not leak private errors or appointment existence.
- **Composition and infrastructure:** The example wires controllers, use cases and infrastructure in `di/`. Our barber shop already does explicit wiring in `apps/barber-shop/src/index.ts`; follow that pattern in a server-only starter composition root, injecting public Core ports and compatible adapters. Keep PostgreSQL, local identity and external provider code in `packages/adapters`. Port contracts flow inward; the app chooses defaults and owns framework/session details. Keep migrations with the store. Replace a persistence store and its unit of work as a compatible pair.
- **Transaction boundary:** The example's bulk-update controller uses nested transactions with savepoints. Do not copy that orchestration. Core owns the booking/amendment unit of work, including occupancy, revision, retry and applicable customer/grant writes. Controllers call one committing capability and never split it into writes. PostgreSQL still enforces concurrent overlap, and tests still verify rollback, stale revisions, retries and business isolation.
- **Credential delivery:** The current port runs inside the database transaction; rollback cannot undo a message already sent by an external provider. Keep the existing app-managed handoff as the starter default. If an external delivery adapter is selected later, review its retry and commit semantics before claiming reliable delivery; injecting a provider alone does not solve this.
- **Read models and UI:** The existing barber catalog view reads SQL in `apps/barber-shop/src/web/catalog.ts`. Keep it working while introducing the starter; for the starter, expose the required authorized, business-scoped data through a reviewed application query contract and its port implementation rather than copying SQL into a route. React components receive display DTOs, copy and event handlers. Reusable components render independently of Next.js, persistence, sessions or a concrete booking runtime.

#### Proposed enforceable rules

1. Core can depend on its own modules, application and ports as permitted in the accepted module map, not on any app, UI, concrete adapter or web/database framework. Adapters import only Core public entry points across the package boundary; they do not depend on apps or UI.
2. The starter consumes only public workspace entry points. Only its server composition root and operator entry points construct concrete adapters or open runtime resources. Server controllers depend on the public application boundary. Neither starter client code nor shared React components import server composition, the Core runtime or Adapters; the reusable component library also does not depend on Next.js. Client-to-server calls go through explicit Next.js server entry points.
3. Enforce dependency edges, including re-exports and type-only imports. Resolve relative paths and configured aliases so an alternate spelling does not bypass the rule. Test allowed and forbidden cases, emit the source/target and a suggested public entry point when applicable, and use one documented command locally and in CI. Keep static checks separate from behavior checks for authorization, consistency and privacy.
4. Put starter-specific rules on the new starter and UI package; do not silently reclassify the existing barber app. Existing accepted rules can be enforced independently; no new dependencies or exceptions take effect before review. No exceptions based on whether a human or AI wrote a change.

#### Delivery sequence and compatibility

1. Verify current package exports and identify the minimal addition for the starter's catalog read flow ([#76](https://github.com/imriShCodeArt/barber-shop/issues/76)). Preserve existing exports and document migrations for any later approved changes.
2. Test interchangeable ports against supported defaults and at least one substitute ([#77](https://github.com/imriShCodeArt/barber-shop/issues/77)). Prove scope checks, atomic writes and denial behavior in the supported persistence path; no new provider is mandated here.
3. Deliver a starter slice from catalog through guest booking before the rest of the accepted customer/staff flows ([#78](https://github.com/imriShCodeArt/barber-shop/issues/78)). Extract shared React controls once starter use defines their needs ([#79](https://github.com/imriShCodeArt/barber-shop/issues/79)). Apply boundary checks alongside these steps ([#80](https://github.com/imriShCodeArt/barber-shop/issues/80)).
4. Keep current tests and Node HTTP app running; compare browser workflows and deploy the second brand independently ([#38](https://github.com/imriShCodeArt/barber-shop/issues/38)). No common database, identity service, or mandatory telemetry across app deployments.
