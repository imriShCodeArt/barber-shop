# Domain Model

**Status:** Conceptual model aligned with [PRODUCT_SPEC.md](PRODUCT_SPEC.md) and accepted with the MVP baseline ([issue #19](https://github.com/imriShCodeArt/barber-shop/issues/19); [issue #2](https://github.com/imriShCodeArt/barber-shop/issues/2)). Domain boundaries were accepted in [issue #52](https://github.com/imriShCodeArt/barber-shop/issues/52). Not a database schema, API, module map, or accepted software architecture.

## Core concepts

| Concept | Essential responsibility |
| --- | --- |
| Business | Identity, time zone, currency and basic booking policy (slot interval and booking horizon); isolation boundary for operational records and permissions. |
| ServiceCategory | Optional business-specific catalog grouping; a service belongs to at most one category in the MVP. |
| Service | Business, name, default price/duration, active status and optional category. Variations and simple add-ons are separate services. |
| Worker | Business-scoped person who performs bookable services; display identity and active status. No login required. |
| WorkerService | Unique worker/service association within one business; eligibility plus optional independent price and duration overrides. |
| WorkingSchedule | Worker's recurring local weekly hours and breaks; absent hours mean unavailable. |
| ScheduleException | Worker-specific local date with replacement working hours/breaks, including empty hours for absence; may record an explicit disruption. |
| BusinessClosure | Business-wide unavailable interval, overriding worker hours and exceptions; may record an explicit disruption. |
| Customer | Business-scoped name and contact method; optional verified link to one UserIdentity. Staff can search, reuse explicitly and correct records; no automatic matching or deduplication. |
| Appointment | Stable business, customer, creation time, channel and identity; current agreed revision, status and reservation lifecycle; an Unserved outcome includes a reason. |
| AppointmentRevision | Immutable agreed worker, scheduled start, currency and ordered service items; records original booking and each committed amendment. |
| AppointmentService | Revision-owned item referencing a service; order and agreed price/duration. |
| UserIdentity | Logical authenticated identity for registered customers and/or staff; can link to multiple business-specific Customer records within its identity realm. No prescribed vendor or mandatory shared identity service. |
| StaffAccess | Identity, business and role/permissions; optional association with a worker, independent of eligibility. |
| AppointmentAccess | Logical appointment-scoped, expiring and revocable authorization for guest retrieval and permitted mutations; supports verified staff-assisted replacement. |

## Relationships

```mermaid
erDiagram
    BUSINESS ||--o{ SERVICE_CATEGORY : groups
    BUSINESS ||--o{ SERVICE : offers
    SERVICE_CATEGORY o|--o{ SERVICE : categorizes
    BUSINESS ||--o{ WORKER : has
    WORKER ||--o{ WORKER_SERVICE : qualifies
    SERVICE ||--o{ WORKER_SERVICE : offered_by
    WORKER ||--o| WORKING_SCHEDULE : follows
    WORKER ||--o{ SCHEDULE_EXCEPTION : adjusts
    BUSINESS ||--o{ BUSINESS_CLOSURE : closes
    BUSINESS ||--o{ CUSTOMER : serves
    BUSINESS ||--o{ APPOINTMENT : contains
    CUSTOMER ||--o{ APPOINTMENT : books
    APPOINTMENT ||--|{ APPOINTMENT_REVISION : records
    WORKER ||--o{ APPOINTMENT_REVISION : assigned_to
    APPOINTMENT_REVISION ||--|{ APPOINTMENT_SERVICE : contains
    SERVICE ||--o{ APPOINTMENT_SERVICE : referenced_by
    BUSINESS ||--|{ STAFF_ACCESS : authorizes
    USER_IDENTITY ||--o{ STAFF_ACCESS : holds
    USER_IDENTITY o|--o{ CUSTOMER : identifies
    WORKER o|--o{ STAFF_ACCESS : optionally_links
    APPOINTMENT ||--o{ APPOINTMENT_ACCESS : grants
```

Cardinalities are conceptual, not storage instructions. Each appointment has exactly one current agreed revision (one worker and one or more sequential services); older revisions never reserve capacity. Workers and customers belong to one business; the same person can have separate records elsewhere. Staff access is business-scoped, with at least one owner-level administrator per initialized business. Customer may have zero or one identity; an identity may link to multiple customer records. Each record remains business-scoped; registered customer access is limited to linked records in the current business. Guest appointment access does not grant access to other bookings. Staff access may restrict appointment operations to the linked worker; customer-directory and recovery permissions are separate.

## Pricing, scheduling and lifecycle

- Effective price/duration = WorkerService override if present, otherwise Service default. Prices are nonnegative, durations positive; use exact money arithmetic and positive elapsed duration.
- Current appointment total and duration = sums of agreed item terms; end = start + duration. Item starts derive from their order. Use unambiguous instants; schedules and exceptions use business-local dates/times.
- Effective hours = weekly hours/breaks replaced by a date exception where present, minus business closures. Availability subtracts occupied intervals from effective hours and checks the whole service sequence. It is calculated, not a reservation. Affected confirmed appointments during unexpected unavailability are derived from current reservations no longer fitting effective hours due to the explicit disruption; no additional appointment status is required.
- Booking time: new bookings and amended starts must be in the future at commitment. The only exception is an authorized immediate walk-in, which starts at the trusted current time assigned at commitment. New scheduled bookings and amendments that change the start use the business's local-midnight slot grid and inclusive local-calendar-day booking horizon. Immediate walk-ins bypass both. An unchanged start is not rechecked against either policy; the other amendment checks still apply.
- Book: create Confirmed appointment and initial revision; reserve its full interval.
- Amend: Confirmed → Confirmed before start. Time-only changes retain terms; retained items with the same worker retain agreed terms; new items use effective terms; a worker change requotes all items. Record customer acceptance of material changes, validate eligibility and full duration, then atomically replace reservation and append the agreed revision. Removed items survive in prior revisions.
- Cancel: Confirmed → Cancelled before start; release capacity. Authorized repeat cancellation is a no-op.
- Outcome: Confirmed → Completed, No-show or Unserved at or after start by authorized staff; retain final reserved interval. Unserved records a non-no-show reason. Terminal states cannot reopen through normal operations. No in-progress state or in-service amendments in MVP.

## Invariants

1. Operational references stay within one business; at least one owner-level access remains. Worker eligibility and authentication are independent.
2. The current agreed revision contains one worker and at least one distinct ordered service. All selected services and worker must be active and eligible at booking/amendment. Prices, durations, worker and order can change through an accepted amendment, never through silent catalog edits. Prior agreed revisions and lifecycle history are immutable; appointment identity, business, customer and creation time do not change.
3. Only the current capacity-blocking interval per appointment participates in overlap checks. For the same worker, overlap exists when startA < endB and startB < endA. Adjacent intervals are allowed; no additional customer-overlap rule is assumed.
4. Validate time, eligibility, availability, newly quoted terms, customer acceptance and authorization at commitment; atomic booking/amendment, idempotent retries and revision checks prevent conflicts, stale writes and resurrection after cancellation. Failure changes nothing of its own.
5. Normal configuration changes and booking/amendment commitments must be checked against each other so that concurrent writes cannot leave a future confirmed booking invalid. An explicit disruption takes effect and blocks new commitments in the affected intervals atomically, without changing existing bookings. Identify affected confirmed bookings and resolve them manually. Preserve referenced history; no implicit cancellations or repricing. Time-zone/currency changes are forbidden after appointment history exists.
6. Check business-scoped staff permissions, verified registered-customer ownership or appointment-scoped guest access on every protected operation; expiration/revocation denies subsequent guest access. Recovery requires independently verified entitlement and authorized staff; replacement revokes superseded access atomically. Customer contact changes do not transfer access. Prevent cross-business access and disclosure of inaccessible appointment details.
7. Registering or authenticating grants no staff permissions. Linking a guest customer record to an identity requires independently verified entitlement to that entire record, explicit authenticated intent and an atomic conflict check. No contact-only linking, record merging or reassignment of an already-linked record. Preserve appointment associations/history; repeat the same authorized link safely. Guest grants remain independently scoped and revocable.

## Open decisions

Non-blocking for these boundaries: exact account and guest credential, verification, recovery and secure delivery mechanisms/expiry; identity, persistence, concurrency and deployment/tenancy mechanisms; implementation-specific policy limits. Business-scoped explicit customer reuse, slot/horizon defaults, no duplicate services and fixed time zone/currency after booking history are accepted in PRODUCT_SPEC.md. Cross-business scheduling, locations, in-service amendments, conditional add-ons and bundles remain deferred.

See [PRODUCT_SPEC.md](PRODUCT_SPEC.md) for behavioral rules. The conceptual module map is proposed in [ARCHITECTURE.md](ARCHITECTURE.md) ([#6](https://github.com/imriShCodeArt/barber-shop/issues/6)).

## Domain boundaries

Accepted in [#52](https://github.com/imriShCodeArt/barber-shop/issues/52). These are business boundaries. A context does not decide a package, database, or API, and it does not have to become one module. Capabilities listed as deferred in PRODUCT_SPEC.md stay outside the map. Authentication technology, credential format, persistence, and deployment remain architecture choices; business-specific access rules remain in Access.

| Context | Role | Owns | Use cases |
| --- | --- | --- | --- |
| Business configuration | Supporting | Business identity, time zone, currency, slot interval, and booking horizon | UC-10 |
| Catalog | Supporting | ServiceCategory, Service, and WorkerService, including eligibility and price or duration overrides | UC-01 |
| Workforce | Supporting | Worker display identity and active status, independent of login | UC-11 |
| Availability | Supporting | WorkingSchedule, ScheduleException, BusinessClosure, and the calculation of effective hours | UC-02 schedule configuration; the time query in UC-03 |
| Customers | Supporting | Customer name/contact and optional verified identity association | UC-13; creating or selecting a customer in UC-04/07; linking in UC-16 with Access |
| Booking | Core | Appointment, AppointmentRevision, AppointmentService, channel, lifecycle, and the current capacity-blocking interval | UC-04/05/06/07/08; appointment details, history and allowed actions in UC-12/13/15. UC-03 discovers times and does not write a reservation |
| Access | Supporting | UserIdentity, StaffAccess, AppointmentAccess; authentication, entitlement verification and authorization | UC-09/14; initial owner grant in UC-10; access checks and recovery in UC-12/15/16 |

Names stay the ones in the concept table. Contexts do not rename service, worker, customer, or appointment.

### Cross-context rules

- Only Booking creates, replaces, or releases a capacity-blocking interval. Availability stores hours, exceptions, and closures, then subtracts Booking's current blocking intervals. Availability does not store reservations.
- A quote reads Catalog for effective terms, Workforce for the active worker, Business configuration when the slot grid and horizon apply, and Availability for an interval that fits. Discovery exposes no other customer's details and does not reserve capacity.
- Commitment rechecks eligibility, availability, quoted terms, and Access. Booking copies the agreed worker, order, price, duration, and start onto an immutable revision. Later catalog edits do not change that revision.
- An amendment stays in Booking. It keeps the same appointment, business, and customer. Time-only changes and retained items for the same worker keep agreed terms. New items, and every item after a worker change, read current Catalog terms. Both the amendment quote and commitment ignore only that appointment's current reservation; other reservations, breaks, and closures still apply. Failure leaves the previous revision in place. A repeated cancellation changes nothing.
- A normal Catalog, Workforce, or Availability change that would invalidate a future confirmed appointment waits until those bookings are resolved. Availability checks schedule edits against current Booking reservations at commitment; Booking checks bookings and amendments against the effective hours in force at commitment. An explicit disruption is the exception: Availability may immediately record the unexpected absence, closure, or overrun as a worker exception or business closure and block new commitments there. Booking lists the affected confirmed appointments for a manual amendment, cancellation, or later outcome. No context cancels, reassigns, or reprices them automatically.
- Outcomes stay in Booking. Completed, No-show, and Unserved keep the reserved interval, so an early finish is not new Availability. An overrun is a disruption. Later bookings are not shifted.
- Customers creates or selects a business-scoped customer record for Booking; a registered booking uses an identity-linked record. Access establishes appointment-scoped access for guest bookings. Booking commits the appointment and reservation together with any customer record or initial guest grant created for that booking. If the booking fails, none of those new records remain. Retrying a successful booking refers to the same appointment and does not create another customer or grant.
- For UC-16, Access verifies authenticated intent and entitlement to the entire guest record; Customers atomically establishes the link if unclaimed or already linked to the same identity. Booking never changes an existing appointment's customer or reservation for linking. Correcting contact details does not transfer identity or AppointmentAccess.
- Access authorizes each protected operation; Customers supplies the verified identity association and Booking supplies appointment details and permitted lifecycle actions for UC-12/13/15. Worker eligibility is not staff permission. A staff member's optional link to a worker is a reference from Access to Workforce. Guest recovery replaces access and does not change the reservation. The first owner grant is created with the business.
- Every business-operational reference stays inside one Business. UserIdentity may identify records in several businesses within its identity realm, but permissions, customer records, appointment queries and reservations remain scoped to one business.

### Review points

The ownership choices are accepted: Worker belongs to Workforce and WorkerService belongs to Catalog; schedules and closures belong to Availability rather than to the worker record or to business policy; staff grants, registered identity and guest appointment grants share Access; Customers owns the verified identity association; outcomes remain inside Booking.
