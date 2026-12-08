# Product Specification

**Status:** Proposed MVP baseline; founder acceptance of detailed business rules remains pending.

## Goal

Provide reusable business logic and documented interfaces for developers, agencies and AI agents building appointment-based web apps. Apps own their design, branding and supported business configuration. The framework is independently usable under Apache 2.0, not a booking SaaS, no-code builder or mandatory hosting service.

Start with generic, predictable workflows and explicit assumptions. No upfront external research; use synthetic scenarios and automated tests, and refine assumptions after a usable MVP.

A worker is a person who performs bookable services, regardless of employment status or whether they have staff access.

## MVP use cases

| ID | Actor | Required behavior |
| --- | --- | --- |
| UC-01 | Owner / authorized staff | Create and edit services, optional categories, default prices/durations, active status and worker eligibility with optional price/duration overrides. |
| UC-02 | Owner / authorized staff | Configure weekly working hours and breaks, worker-specific date exceptions and business-wide closures. |
| UC-03 | Customer | Select one or more services and a worker eligible for all of them; discover effective terms and available times without exposing other customers' details or reserving capacity. |
| UC-04 | Customer / authorized staff | Book one or more sequential services with one available worker, confirm current terms and return appointment details and authorized access. |
| UC-05 | Customer / authorized staff | Amend a future confirmed appointment's time, worker or ordered services; confirm changed terms and replace the reservation atomically. |
| UC-06 | Customer / authorized staff | Cancel a future confirmed appointment, release capacity and preserve history. |
| UC-07 | Authorized staff | Record phone, walk-in and other manual bookings under the same rules; retain booking channel. |
| UC-08 | Authorized staff | View permitted daily appointments ordered by start time; record completion or no-show. |
| UC-09 | Owner | Grant and revoke business-scoped staff access; retain at least one owner-level administrator. |
| UC-10 | Authorized setup operator / owner | Initialize business identity, time zone, currency and owner access through trusted setup. |
| UC-11 | Owner / authorized staff | Create, edit, activate and deactivate workers independently of their login permissions. |
| UC-12 | Customer / authorized staff | Securely retrieve permitted appointment details and available actions without changing the reservation. |

## Essential rules and acceptance checks

The following working assumptions and testable requirements consolidate the earlier detailed specification. The use-case IDs remain stable.

- **Scope (UC-01, 04):** one customer, one explicitly selected active worker eligible for every selected service, one or more sequential active services, and one business per appointment. A sole eligible worker may be preselected. Services have a name, positive default duration and nonnegative default price in the business currency. WorkerService defines eligibility and optional independent price/duration overrides; omitted overrides use service defaults. A service may belong to one optional business-specific category. Basic variations and add-ons are separate services. Totals equal the sums of effective booked item durations and prices. Require reconfirmation if quoted terms change before commitment.
- **Availability (UC-02, 03, 04, 05, 07):** apply date-specific worker exceptions to weekly hours and breaks, then subtract business-wide closures and capacity-blocking reservations. An exception replaces the affected local day's effective hours/breaks (empty hours means absent); business closures always take precedence. Reserve one continuous interval for the combined service duration, in order without gaps or overlaps; the entire interval must fit effective availability. A day without effective hours has no availability. Adjacent intervals may meet at their boundaries. Use unambiguous instants in the business time zone; reject nonexistent local times and distinguish or reject ambiguous ones. Invalid schedules or selections are rejected.
- **Time (UC-04, 05, 06, 07):** selected booking times must be future at commitment; only an authorized immediate walk-in may start at the trusted current time assigned at commitment. No retrospective entry. Amendments and cancellation are permitted before the current appointment starts; any amended start must also be future at commitment.
- **Consistency (UC-04, 05, 06):** recheck availability, eligibility, newly quoted terms, authorization and relevant state at commitment. Overlapping concurrent bookings for the same worker cannot both succeed; booking and amendment retries must not duplicate effects. An amendment excludes its own existing reservation from conflict checks, preserves identity/business/customer, and atomically replaces capacity and records the agreed revision; failure changes nothing of its own. Reject stale revisions and prevent concurrent cancellation from being undone. Repeated authorized cancellation is a no-op. Different eligible workers may be booked simultaneously.
- **Amendments (UC-05):** time-only changes and unchanged items for the same worker preserve booked terms; newly added items use current effective terms, removed items leave the current total, and changing worker requotes every selected item using the new worker's effective terms. Recompute totals and end time, validate all selected services and the complete interval, and obtain customer acceptance of material changes (including changed worker, time, services, price or duration) before committing; authorized staff can record acceptance on the customer's behalf. Keep at least one item. Preserve immutable prior agreed revisions, including worker, ordered services, individual terms and scheduled times; do not reprice solely because the catalog changes.
- **Lifecycle (UC-06, 08):** Confirmed may become Cancelled before start, or Completed / No-show at or after start by authorized staff when appropriate. Terminal states cannot be changed through ordinary operations. Cancelled releases capacity; completion and no-show do not shorten the reserved interval. Preserve appointment identity, business, customer association, creation time and append-only revision/status history. Current booked items, worker, duration and price may change only through a successful amendment. No implicit cancellation, repricing or hard deletion of referenced history.
- **Configuration (UC-01, 02, 10, 11):** catalog prices, durations and overrides apply to new items or explicit requotes, not silently to existing bookings; resolve incompatible future confirmed appointments before changing hours, eligibility for any booked service or deactivating services/workers. Setup must not leave a usable ownerless business or allow unauthorized claims of an existing business. Invalid writes make no changes of their own. Time-zone/currency changes after bookings exist need an explicit policy.
- **Access (UC-04, 05, 06, 08, 09, 10, 12):** guest booking needs a name and one contact method; no mandatory account or full CRM. Customers and workers are business-scoped, not shared across businesses (separate records for the same person); no cross-business scheduling or branch allocation in the MVP. Guest access is limited to one appointment, securely established, revocable and expiring; an opaque high-entropy token is one possible mechanism, stored securely without plaintext secrets. Staff identities and business-scoped permissions are independent of worker records; authenticate and authorize per business and operation. Check access on every protected operation, including existing sessions after revocation. Prevent cross-business access, privilege escalation and removal of the last owner-level access. Unauthorized retrieval or mutation must not reveal private details or existence of inaccessible appointments. Worker eligibility and staff authorization are separate.

## Deferred

Multi-worker bookings, parallel services, processing intervals, branch/location allocation, cross-business scheduling, conditional add-ons, discounted bundles, separate resources (chairs, rooms, equipment), group capacity, recurring sessions, automatic worker assignment, buffers, configurable cutoffs, waitlists, retrospective corrections, advanced CRM, payments, notifications, loyalty, marketing automation and advanced analytics. Commercial app generation, AI-powered generation and managed services are outside the open core's MVP.

Open product decisions: guest credential delivery/recovery and contact verification, booking horizon, slot increments, policy configuration, time-zone/currency change rules and choice of second reference app.

## Success criteria

Two independently branded applications (first a barber shop) use the same core without source changes. Core logic is independent of UI, modular, extensible, documented and tested; UI components are optional. Provide public interfaces, examples, upgrade guidance and integration/testing/deployment documentation. Demonstrate reduced development effort versus rebuilding equivalent functionality and reliable scheduling, authorization and data integrity.

For the full prior workflow details and 50 individually numbered acceptance criteria, see the [historical specification](https://github.com/imriShCodeArt/barber-shop/blob/d8c21535a4b9ceaddf3fe00eb3b4d19f7f2cb828/docs/product/USE_CASES.md). It is reference history, not a second active specification; where its former single-service, fixed service-level pricing or time-only rescheduling rules conflict, this specification takes precedence.
