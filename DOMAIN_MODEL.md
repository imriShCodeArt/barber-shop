# Domain Model

**Status:** Proposed conceptual model for [issue #2](https://github.com/imriShCodeArt/barber-shop/issues/2), based on [PRODUCT_SPEC.md](PRODUCT_SPEC.md). Not a database schema, API or accepted architecture.

## Core concepts

| Concept | Essential information / responsibility |
| --- | --- |
| Business | Identity, time zone, currency; scope of configuration, scheduling and permissions. |
| Service | Business, name, current price and duration, active status. |
| Worker | Person who performs bookable services for a business (employee, contractor or owner); business, display identity, active status and eligible services. A worker need not have a login. |
| Schedule | Worker's recurring local working intervals, breaks and date-specific exceptions; business-wide closures apply where relevant. |
| Customer | Business-scoped name and contact method; may be a guest. No mandatory account or customer deduplication. |
| Appointment | Business, customer, one worker, ordered booked services, start, status and booking channel. Owns the reservation and appointment lifecycle. |
| AppointmentService | Appointment-owned item: service identity, order, booked duration and price. Preserves agreed terms independently of catalog edits. |
| Staff access | Authenticated identity, business and role/permissions; optional association with a worker, independent of service eligibility. |
| Appointment access | Logical authorization to retrieve/manage a particular appointment; credential representation and delivery remain open. |

## Relationships

```mermaid
erDiagram
    BUSINESS ||--o{ SERVICE : offers
    BUSINESS ||--o{ WORKER : has
    BUSINESS ||--o{ CUSTOMER : serves
    BUSINESS ||--o{ APPOINTMENT : contains
    BUSINESS ||--|{ STAFF_ACCESS : authorizes
    WORKER }o--o{ SERVICE : eligible_for
    WORKER ||--o| SCHEDULE : follows
    WORKER ||--o{ APPOINTMENT : performs
    CUSTOMER ||--o{ APPOINTMENT : books
    APPOINTMENT ||--|{ APPOINTMENT_SERVICE : contains
    SERVICE ||--o{ APPOINTMENT_SERVICE : referenced_by
```

Relationships are conceptual cardinalities, not tables or persistence decisions. A worker can exist before hours are configured; no effective hours means no availability. Staff access includes at least one owner-level administrator per initialized business. Appointment access is scoped to one appointment, not to a customer's entire history. A customer association does not imply a registered account or require matching separate guest bookings.

## Derived values and scheduling

- Appointment duration = sum of booked item durations; total price = sum of booked item prices in the booked currency; end = start + total duration. Item starts are derived from order and preceding durations.
- Represent money with exact arithmetic, duration as positive elapsed time and appointment boundaries as unambiguous instants. Working hours and local dates use the business time zone.
- Availability = effective working intervals minus breaks, closures, absences and capacity-blocking reservations. It is computed for the complete requested service sequence and an eligible worker; it is not a reservation or necessarily a stored entity.

## Appointment lifecycle

| Operation | Allowed transition / result |
| --- | --- |
| Book | New → Confirmed; reserve the full interval. |
| Reschedule | Confirmed → Confirmed before start; atomically replace the interval, keeping the same worker, ordered items and booked terms. |
| Cancel | Confirmed → Cancelled before start; release capacity. Authorized repeat cancellation is a no-op. |
| Record outcome | Confirmed → Completed or No-show at or after start, by authorized staff; retain the original reserved interval. |

Terminal states cannot be reopened through normal operations. Booking channel (online, phone, walk-in, other manual) does not change scheduling semantics.

## Invariants

1. Related records belong to the same business. Initialization establishes owner access; revocation cannot remove the last owner-level access.
2. An appointment contains at least one active service at booking, performed sequentially by one active worker eligible for all selected services. Booked item order, prices, durations and currency survive catalog changes.
3. For capacity-blocking appointments of the same worker, half-open intervals cannot overlap: overlap exists when startA < endB and startB < endA. Adjacent intervals are allowed; no additional customer-overlap rule is assumed.
4. Validate eligibility, time, availability, terms and authorization at commitment. Booking retries are idempotent; concurrent booking, rescheduling, cancellation and conflicting configuration changes must preserve invariants. Failure makes no changes of its own.
5. Resolve incompatible future confirmed appointments before changing hours, eligibility or active status. Retain referenced history; do not silently cancel or reprice bookings.
6. Staff permissions and appointment-scoped customer access are checked on every protected operation; no cross-business access or disclosure of inaccessible appointment details.

The [product specification](PRODUCT_SPEC.md) supplies the full behavioral rules and acceptance checks.

## Open decisions

- Guest credential delivery/recovery, contact verification and whether/how customer records are reused.
- Booking horizon, slot increments, configuration policies and business time-zone/currency changes.
- Persistence, transaction/concurrency mechanism, exact types, identity integration and deployment/tenancy model.

The next step is to compare this model with the experimental `draft` prototype and identify module boundaries. Formal scope and model acceptance remain with the founder.
