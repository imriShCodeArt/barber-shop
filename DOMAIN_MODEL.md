# Domain Model

**Status:** Proposed conceptual model for [issue #2](https://github.com/imriShCodeArt/barber-shop/issues/2), aligned with [PRODUCT_SPEC.md](PRODUCT_SPEC.md). Not a database schema, API or accepted architecture.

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
| Customer | Business-scoped name and contact method; may be a guest. Staff can search, reuse explicitly and correct records; no automatic matching or deduplication. |
| Appointment | Stable business, customer, creation time, channel and identity; current agreed revision, status and reservation lifecycle; an Unserved outcome includes a reason. |
| AppointmentRevision | Immutable agreed worker, scheduled start, currency and ordered service items; records original booking and each committed amendment. |
| AppointmentService | Revision-owned item referencing a service; order and agreed price/duration. |
| UserIdentity | Logical authenticated identity; no prescribed authentication vendor or shared customer account. |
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
    WORKER o|--o{ STAFF_ACCESS : optionally_links
    APPOINTMENT ||--o{ APPOINTMENT_ACCESS : grants
```

Cardinalities are conceptual, not storage instructions. Each appointment has exactly one current agreed revision (one worker and one or more sequential services); older revisions never reserve capacity. Workers and customers belong to one business; the same person can have separate records elsewhere. Staff access is business-scoped, with at least one owner-level administrator per initialized business. Guest appointment access does not grant access to other bookings. Staff access may restrict appointment operations to the linked worker; customer-directory and recovery permissions are separate.

## Pricing, scheduling and lifecycle

- Effective price/duration = WorkerService override if present, otherwise Service default. Prices are nonnegative, durations positive; use exact money arithmetic and positive elapsed duration.
- Current appointment total and duration = sums of agreed item terms; end = start + duration. Item starts derive from their order. Use unambiguous instants; schedules and exceptions use business-local dates/times.
- Effective hours = weekly hours/breaks replaced by a date exception where present, minus business closures. Availability subtracts occupied intervals from effective hours and checks the whole service sequence. It is calculated, not a reservation. Business policy filters new scheduled starts (local slot grid and booking horizon). Affected confirmed appointments during unexpected unavailability are derived from current reservations no longer fitting effective hours due to the explicit disruption; no additional appointment status is required.
- Book: create Confirmed appointment and initial revision; reserve its full interval.
- Amend: Confirmed → Confirmed before start. Time-only changes retain terms; retained items with the same worker retain agreed terms; new items use effective terms; a worker change requotes all items. Record customer acceptance of material changes, validate eligibility and full duration, then atomically replace reservation and append the agreed revision. Removed items survive in prior revisions.
- Cancel: Confirmed → Cancelled before start; release capacity. Authorized repeat cancellation is a no-op.
- Outcome: Confirmed → Completed, No-show or Unserved at or after start by authorized staff; retain final reserved interval. Unserved records a non-no-show reason. Terminal states cannot reopen through normal operations. No in-progress state or in-service amendments in MVP.

## Invariants

1. Operational references stay within one business; at least one owner-level access remains. Worker eligibility and authentication are independent.
2. The current agreed revision contains one worker and at least one distinct ordered service. All selected services and worker must be active and eligible at booking/amendment. Prices, durations, worker and order can change through an accepted amendment, never through silent catalog edits. Prior agreed revisions and lifecycle history are immutable; appointment identity, business, customer and creation time do not change.
3. Only the current capacity-blocking interval per appointment participates in overlap checks. For the same worker, overlap exists when startA < endB and startB < endA. Adjacent intervals are allowed; no additional customer-overlap rule is assumed.
4. Validate time, eligibility, availability, newly quoted terms, customer acceptance and authorization at commitment; atomic booking/amendment, idempotent retries and revision checks prevent conflicts, stale writes and resurrection after cancellation. Failure changes nothing of its own.
5. Resolve incompatible future confirmed bookings before normal configuration changes. Explicit unexpected unavailability may be recorded immediately without mutating affected bookings; prevent new commitments there, identify affected confirmed bookings and resolve them manually. Preserve referenced history; no implicit cancellations or repricing. Time-zone/currency changes are forbidden after appointment history exists.
6. Check staff permissions and appointment-scoped guest access on every protected operation; expiration/revocation denies subsequent guest access. Recovery requires independently verified entitlement and authorized staff; replacement revokes superseded access atomically. Customer contact changes do not transfer access. Prevent cross-business access and disclosure of inaccessible appointment details.

## Open decisions

Non-blocking for domain boundaries: exact guest credential, verification and secure delivery mechanisms/expiry; identity, persistence, concurrency and deployment/tenancy mechanisms; implementation-specific policy limits. Business-scoped explicit customer reuse, slot/horizon defaults, no duplicate services and fixed time zone/currency after booking history are proposed in PRODUCT_SPEC.md. Cross-business scheduling, locations, in-service amendments, conditional add-ons and bundles remain deferred.

See [PRODUCT_SPEC.md](PRODUCT_SPEC.md) for behavioral rules. Next: record founder acceptance of the revised MVP baseline, then identify domain boundaries and evaluate the experimental `draft` prototype.
