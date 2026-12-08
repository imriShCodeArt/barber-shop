# Architecture

**Status:** Domain boundaries and the conceptual module map are accepted ([issue #52](https://github.com/imriShCodeArt/barber-shop/issues/52), [issue #6](https://github.com/imriShCodeArt/barber-shop/issues/6)). Stack, package layout, persistence and deployment remain undecided.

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
| Customization and extension points | [#8](https://github.com/imriShCodeArt/barber-shop/issues/8) | Open |
| Stack, repository structure, build/test workflow | [#4](https://github.com/imriShCodeArt/barber-shop/issues/4) | Open |
| Persistence, concurrency and authentication integration | [#22](https://github.com/imriShCodeArt/barber-shop/issues/22) | Open |
| Independent deployment vs multi-tenancy | [#23](https://github.com/imriShCodeArt/barber-shop/issues/23) | Open |

A bounded context does not decide a package, database, or HTTP API, and it does not have to become one module. Define development commands and quantitative reliability/performance targets when those decisions are made.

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

An application boundary composes multi-module writes. Whether that boundary is a small core package or lives in each app is a packaging question for [#4](https://github.com/imriShCodeArt/barber-shop/issues/4). It is not an eighth domain module and it does not own appointments, hours or permissions.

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

### Ports for later issues

These are required interfaces, not chosen vendors or packages. Detail belongs in [#8](https://github.com/imriShCodeArt/barber-shop/issues/8) and [#22](https://github.com/imriShCodeArt/barber-shop/issues/22):

- Trusted clock for walk-in start times.
- Identity registration, authentication and account recovery.
- Entitlement verification for guest recovery and customer linking.
- Secure delivery of guest appointment credentials.
- Persistence and a unit of work that can commit or reject a cross-module write as one result.

The MVP needs no notification, payment or App Factory port.

### Open questions

Non-blocking for this map, and not decided here:

- How packages and repositories group these modules ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)).
- Where the application composition boundary lives ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)).
- Customization versus fixed core rules, optional UI and adapter examples ([#8](https://github.com/imriShCodeArt/barber-shop/issues/8)).
- Persistence, concurrency, identity adapters and credential format ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)).
- Independent deployment versus shared tenancy ([#23](https://github.com/imriShCodeArt/barber-shop/issues/23)).

### Review points

Accepted: the seven modules keep the accepted context ownership; Booking orchestrates quote and commitment rather than introducing a separate domain module; occupancy flows from Booking into Availability as an input; Access stays independent of Booking and Workforce; presentation and the App Factory stay outside the core.

## Decision log

For significant decisions, record the date, status (proposed/accepted/rejected/superseded), context, alternatives, choice, consequences and linked issue/PR here. Keep previous decisions traceable; use separate ADR files only when the decision warrants them. Founder acceptance is explicit ([GOVERNANCE.md](GOVERNANCE.md); [issue #7](https://github.com/imriShCodeArt/barber-shop/issues/7)).

### 2026-12-08 — Conceptual module map

- **Status:** Accepted
- **Context:** Translate the accepted bounded contexts into software module responsibilities without choosing a stack or package layout ([#6](https://github.com/imriShCodeArt/barber-shop/issues/6)).
- **Alternatives:** Merge Catalog with Workforce; add a separate orchestration module; let Availability depend on Booking for occupancy.
- **Choice:** Seven modules matching the seven contexts; Booking orchestrates quote and commitment; occupancy and affected-appointment lists are Booking outputs consumed as inputs; Access stays independent of Booking and Workforce; UI and the App Factory stay outside the core.
- **Consequences:** Public contracts and dependency direction are the baseline for extension points ([#8](https://github.com/imriShCodeArt/barber-shop/issues/8)), packaging ([#4](https://github.com/imriShCodeArt/barber-shop/issues/4)), and persistence/authentication ([#22](https://github.com/imriShCodeArt/barber-shop/issues/22)). No stack, package layout, database, or HTTP API is chosen.
- **Decision:** [Founder comment on #6](https://github.com/imriShCodeArt/barber-shop/issues/6#issuecomment-7516918342); map recorded in [PR #56](https://github.com/imriShCodeArt/barber-shop/pull/56).
