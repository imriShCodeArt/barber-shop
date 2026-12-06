# MVP Use Case Specification

**Status:** Proposed baseline, maintained on `main`; explicit founder acceptance is recorded separately from merging a documentation PR. Assumption-driven; no external research is required to proceed.
**Scope:** Generic individual appointment workflows for the barber shop reference application and comparable appointment-based businesses.
**Related:** [Project specification](../../PROJECT_SPEC.md), [Domain discovery](DOMAIN_DISCOVERY.md), [Issue #3](https://github.com/imriShCodeArt/barber-shop/issues/3), [Issue #5](https://github.com/imriShCodeArt/barber-shop/issues/5).

This document defines observable behavior, not UI layouts, APIs, storage models, package boundaries, or technology choices. All examples are synthetic.

## Actors and permissions

| Actor | Responsibility |
| --- | --- |
| Customer | Discover services and availability; create and manage their own appointments through authorized access. |
| Service provider | Perform services; view and manage appointments within assigned permissions. |
| Authorized staff | Manage bookings and operational configuration within granted permissions; may also be a provider. |
| Business owner | Configure business details, services, staff, schedules, and access; manage all appointments within their business. |
| Authorized application setup operator | Establish the initial business and owner through a trusted setup operation; this may be the owner when the application permits it. |

Provider eligibility to perform a service and permission to administer appointments are distinct concepts. A sole proprietor can perform multiple actor roles.

## Working assumptions for the initial MVP

These are proposed defaults, not validated market findings or permanent limitations.

| ID | Assumption |
| --- | --- |
| WA-01 | One appointment reserves one eligible provider for one customer and one service, at one business. Independent resources, group capacity and multi-service appointments are deferred. |
| WA-02 | Each service has a fixed positive duration and a nonnegative price in the business currency. No payment is collected by the core MVP; appointment terms are recorded at confirmation. |
| WA-03 | Customers select a provider explicitly. A sole eligible provider may be preselected by the application. Automatic allocation is deferred. |
| WA-04 | Weekly working hours, breaks and date-specific unavailability determine the provider's working intervals. Times are interpreted in the business time zone. |
| WA-05 | Guest booking is supported as a proposed default. Collect a customer name and one contact method; management access requires a secure, appointment-scoped authorization mechanism. Staff use authenticated, authorized access. No mandatory customer account or full CRM is assumed. |
| WA-06 | Customer booking targets future start times. Cancellation and rescheduling are permitted for confirmed appointments before their start, subject to the applicable rules. No deposits, configurable cutoffs, waiting lists, or override of capacity constraints in the first baseline. |
| WA-07 | A confirmed booking occupies its scheduled provider interval. Cancelled bookings release it; completed and no-show bookings retain their historical record and do not create extra capacity within their originally scheduled interval. |
| WA-08 | A walk-in or phone booking uses the same scheduling rules as an online booking. For an authorized immediate walk-in, the actual start is assigned from the trusted clock at commitment; no caller-supplied past start or retrospective entry is permitted. |
| WA-09 | Configuration changes apply to future booking requests; they do not silently alter, invalidate, cancel or reprice existing appointments. Changes that would make a future confirmed booking incompatible with service eligibility or working hours require resolution first. |
| WA-10 | Booking interval boundaries are half-open: an appointment ending at a time does not conflict with another starting at that time. Additional buffer times and configurable slot increments remain optional future decisions; do not assume a specific increment. |
| WA-11 | Business identity, time zone, currency and initial owner access are established before scheduling. The trusted setup mechanism and rules for subsequent time-zone/currency changes remain open; existing booked terms must not be silently reinterpreted. |

## Common behavioral rules

- Every write verifies actor authorization and the correct business context; initial business creation uses a trusted setup operation rather than existing business membership. Public availability reveals times and relevant service/provider information, not other customers' details.
- A valid booking must use an active service and an active eligible provider, have a positive duration, fit entirely inside available working intervals, and not overlap another capacity-blocking appointment for that provider.
- Availability is advisory until confirmation. Concurrent booking, rescheduling, cancellation and configuration operations must preserve capacity, eligibility, authorization and lifecycle invariants; a repeated submission must not create multiple bookings for the same request. A failed operation does not undo a separate authorized operation that has already committed.
- Scheduling uses unambiguous instants and the business time zone. Nonexistent local times are not offered; ambiguous local times must be distinguished or rejected rather than silently interpreted.
- A failed or unauthorized operation makes no changes of its own. Return an actionable outcome without exposing another customer's data.
- Preserve historical appointment details, including booked service, provider, times, duration, price and status. Do not hard-delete referenced records in a way that destroys history.
- Proposed appointment statuses: Confirmed, Cancelled, Completed, No-show. Confirmed may be rescheduled while retaining its status; cancellation is allowed before start; authorized staff may mark completion or no-show at or after the start as appropriate. Terminal statuses cannot be changed by ordinary booking operations. Administrative corrections are outside this baseline.

## Use case index

| ID | Use case | Primary actor |
| --- | --- | --- |
| UC-01 | Configure services and eligible providers | Owner / authorized staff |
| UC-02 | Configure working hours and exceptions | Owner / authorized staff |
| UC-03 | Discover available appointment times | Customer |
| UC-04 | Book a service | Customer / authorized staff |
| UC-05 | Reschedule an appointment | Customer / authorized staff |
| UC-06 | Cancel an appointment | Customer / authorized staff |
| UC-07 | Record a walk-in or phone booking | Authorized staff |
| UC-08 | Review daily appointments and record outcomes | Authorized staff |
| UC-09 | Control staff access | Owner |
| UC-10 | Initialize business configuration | Authorized setup operator / owner |
| UC-11 | Manage service providers | Owner / authorized staff |
| UC-12 | Retrieve appointment details | Customer / authorized staff |

## UC-01 — Configure services and eligible providers

**Goal:** Maintain an accurate service catalog and determine who may perform each service.

**Preconditions:** The actor has service-management permission; the business context is established.

**Main flow:**
1. Create or edit a service with name, duration, price and availability status.
2. Assign eligible active providers.
3. Validate and save the configuration.
4. Make active offerings with eligible providers available for subsequent booking requests.

**Alternatives:** Reject missing names, nonpositive durations and negative prices. Permit an offering with no eligible providers to exist but do not offer it for booking. Deactivation or eligibility changes that would invalidate future confirmed bookings require those bookings to be resolved first. Existing booked terms are preserved when prices or durations change.

**Postcondition:** Valid catalog and eligibility changes are stored; existing appointment history remains intact.

**Acceptance criteria:**
- UC-01.AC1: A service with valid duration and price can be saved and assigned to an eligible provider.
- UC-01.AC2: Invalid values or unauthorized writes are rejected without changing the catalog.
- UC-01.AC3: Inactive services and ineligible providers cannot be used for new bookings.
- UC-01.AC4: A price or duration edit does not change previously confirmed appointment terms.

## UC-02 — Configure working hours and exceptions

**Goal:** Define when providers can accept appointments.

**Preconditions:** Authorized actor; provider belongs to the business.

**Main flow:**
1. Define recurring weekly working intervals for a provider in the business time zone.
2. Specify breaks, holidays, time off or date-specific exceptions.
3. Validate interval ordering and consistency.
4. Check for conflicts with future confirmed appointments and save if compatible.
5. Recompute availability for subsequent requests.

**Alternatives:** Reject invalid intervals and conflicting schedule updates; identify affected appointments for authorized staff to resolve via rescheduling or cancellation. A day without working hours has no bookable availability. An unavailable interval takes precedence over otherwise available hours.

**Postcondition:** Effective availability reflects the saved schedule without silently invalidating confirmed appointments.

**Acceptance criteria:**
- UC-02.AC1: An appointment cannot be offered outside working hours or across a break.
- UC-02.AC2: A date-specific absence removes affected availability.
- UC-02.AC3: Changes incompatible with future confirmed bookings are rejected until resolved.
- UC-02.AC4: Invalid intervals and unauthorized changes leave the previous schedule intact.

## UC-03 — Discover available appointment times

**Goal:** Find valid times for a selected service and eligible provider.

**Preconditions:** An active service and eligible active provider exist.

**Main flow:**
1. Select a service, provider and requested date or date range.
2. Determine the applicable duration and effective working intervals.
3. Exclude past times, unavailable intervals and capacity-blocking appointments.
4. Return bookable times whose entire service interval fits the remaining availability.

**Alternatives:** Return an empty result if no times remain. Reject invalid selections or inactive/ineligible combinations. Handle dates at time-zone transitions unambiguously. A displayed time may become unavailable before confirmation; UC-04 rechecks it.

**Postcondition:** The customer receives eligible candidate times; no capacity is reserved.

**Acceptance criteria:**
- UC-03.AC1: Every offered time can accommodate the full selected service duration under current constraints.
- UC-03.AC2: Existing bookings, breaks and time off exclude overlapping candidates.
- UC-03.AC3: No available time is returned for an ineligible provider.
- UC-03.AC4: Availability responses contain no other customers' private information.

## UC-04 — Book a service

**Goal:** Confirm a new appointment for a customer.

**Preconditions:** Service, provider and proposed start time are selected; required customer information is supplied; staff requests are authorized.

**Main flow:**
1. Receive the booking request, including customer identification and contact method.
2. Validate the actor, business, service, provider, time and customer data.
3. Present or confirm the applicable service duration and price.
4. Recheck availability and booking rules at commitment, including concurrent requests and any changed terms. For a new booking with a selected time, the start must still be in the future; only the immediate walk-in path in UC-07 may assign the current start at commitment.
5. Create exactly one confirmed appointment and return its details and authorized management access.

**Alternatives:** If the slot is unavailable, reject and allow another selection. If terms changed since selection, require confirmation of current terms before booking. Invalid or incomplete data produces a validation error. A retried successful submission returns the existing result rather than creating another appointment.

**Postcondition:** One confirmed appointment occupies the provider interval; otherwise no booking is created.

**Acceptance criteria:**
- UC-04.AC1: A valid request creates one confirmed appointment with the agreed service, provider, times and terms.
- UC-04.AC2: Two concurrent requests for overlapping intervals of the same provider cannot both succeed.
- UC-04.AC3: A failed booking creates no appointment or occupied capacity.
- UC-04.AC4: Retrying the same successful request does not create a duplicate.
- UC-04.AC5: The customer can access only the appointment they are authorized to manage.

## UC-05 — Reschedule an appointment

**Goal:** Change the scheduled interval of a confirmed future appointment.

**Preconditions:** Appointment is confirmed and has not started; the actor has permission to manage it.

**Main flow:**
1. Select the existing appointment and a new time for the same provider and booked service.
2. Use the booked duration to evaluate replacement availability, excluding the appointment's own existing reservation from conflict checks.
3. Verify permissions, applicable rules and availability at commitment.
4. Replace the reservation atomically, preserving appointment identity and original booked terms.
5. Return updated appointment details.

**Alternatives:** Reject a conflicting or invalid replacement and keep the original reservation unchanged. A request to keep the existing time is a no-op. Terminal or started appointments cannot be rescheduled through this use case. Changing service or provider is deferred; a separate booking and cancellation may be used, with no guarantee of atomic replacement.

**Postcondition:** A successful reschedule replaces the existing reservation atomically while keeping the appointment Confirmed. A failed reschedule makes no change of its own; if a concurrent authorized cancellation or other state transition has committed, that resulting state is retained. No operation may resurrect a terminal appointment.

**Acceptance criteria:**
- UC-05.AC1: A valid reschedule reserves the new interval and releases the old interval.
- UC-05.AC2: A failed or competing reschedule makes no change of its own. If a concurrent cancellation wins, the appointment remains Cancelled and its capacity is released; if a reschedule wins first, subsequent cancellation must operate on the current state and authorization rules.
- UC-05.AC3: Overlapping the appointment's own original interval is permitted if all other constraints hold.
- UC-05.AC4: Unauthorized or terminal-state requests make no change.

## UC-06 — Cancel an appointment

**Goal:** Cancel a confirmed future appointment and release its reservation.

**Preconditions:** Authorized actor; appointment is Confirmed and has not started, or is already Cancelled for an idempotent repeat.

**Main flow:**
1. Identify the appointment and request cancellation.
2. Verify access. If already Cancelled, return its existing status without mutation. Otherwise verify that it is still Confirmed and has not started, and check applicable cancellation rules.
3. Change the appointment status to Cancelled and release its future capacity atomically.
4. Return the resulting status.

**Alternatives:** Repeating an authorized cancellation of an already cancelled appointment is a no-op. Reject cancellation of started, completed or no-show appointments through ordinary operations. No payment or notification side effects are required in this MVP.

**Postcondition:** Appointment history is retained; cancelled capacity becomes available subject to other constraints.

**Acceptance criteria:**
- UC-06.AC1: Cancelling a confirmed future appointment releases its interval.
- UC-06.AC2: Cancellation preserves the historical appointment record.
- UC-06.AC3: Repeated cancellation does not create duplicate state changes.
- UC-06.AC4: Unauthorized requests cannot cancel or disclose an appointment.

## UC-07 — Record a walk-in or phone booking

**Goal:** Enter bookings received outside the online customer flow.

**Preconditions:** Staff member is authenticated and authorized; service and eligible provider exist.

**Main flow:**
1. Enter the required customer information and select a service/provider.
2. Select an available future time or request an immediate walk-in. For an immediate walk-in the trusted clock supplies the start at commitment; evaluate the full duration from that instant.
3. Confirm the applicable duration and price.
4. Use the same validation and conflict-prevention behavior as UC-04.
5. Record the confirmed appointment and its booking channel (online, phone, walk-in or other manual).

**Alternatives:** If the provider is unavailable, select an alternative eligible time/provider or decline the request. Staff cannot bypass capacity constraints. Retrospective booking entry is deferred.

**Postcondition:** The manual booking appears in the same schedule as online bookings.

**Acceptance criteria:**
- UC-07.AC1: Valid phone and walk-in bookings appear in the shared schedule.
- UC-07.AC2: A manual booking conflicts with online reservations exactly as an online booking would.
- UC-07.AC3: Staff lacking permission cannot create a manual booking.
- UC-07.AC4: Booking channel is retained without changing scheduling semantics.
- UC-07.AC5: An authorized immediate walk-in can start at the trusted current time if its full interval is available; a supplied past time is rejected.

## UC-08 — Review daily appointments and record outcomes

**Goal:** Allow staff to see their authorized schedule and record appointment outcomes.

**Preconditions:** Authenticated actor with appointment-view or outcome-management permission.

**Main flow:**
1. Select a business-local date and, where authorized, a provider.
2. Return permitted appointments ordered by start time with their status and necessary operational details.
3. Select a confirmed appointment.
4. Once it has started, record Completed when the service has been performed or No-show when the customer did not attend.
5. Save the outcome and retain the appointment history.

**Alternatives:** A day with no appointments returns an empty schedule. Reject premature outcome changes or invalid transitions. Staff without outcome-management permission may only view their authorized subset. Early completion does not automatically shorten the reserved interval.

**Postcondition:** The schedule shows the recorded outcome, with no unauthorized disclosure or implicit capacity changes.

**Acceptance criteria:**
- UC-08.AC1: Staff can view only the appointments and customer details allowed by their permissions.
- UC-08.AC2: A confirmed appointment can be marked completed or no-show only by authorized staff at or after its start.
- UC-08.AC3: Invalid status transitions leave the record unchanged.
- UC-08.AC4: Recording an outcome preserves historical terms and scheduled times.

## UC-09 — Control staff access

**Goal:** Configure which staff can view and perform business operations.

**Preconditions:** Authenticated business owner with access-management permission.

**Main flow:**
1. Select or establish a staff identity through the application's authentication integration.
2. Grant the appropriate business-scoped role or permissions.
3. Save the assignment.
4. Apply authorization to future protected operations.
5. Revoke access when a staff member no longer requires it.

**Alternatives:** Reject unauthorized grants, invalid staff identities and assignments outside the business context. Prevent removal of the last owner-level administrative access. Revoking staff access does not cancel appointments or automatically deactivate the provider.

**Postcondition:** Protected operations reflect current permission assignments; no booking or schedule is modified implicitly.

**Acceptance criteria:**
- UC-09.AC1: A permitted staff member can perform granted operations and is denied ungranted operations.
- UC-09.AC2: Revoked permissions no longer authorize subsequent protected operations, including from an existing session.
- UC-09.AC3: A staff member cannot access another business's protected data or grant themselves additional permissions.
- UC-09.AC4: Access management cannot leave the business without owner-level administration.

## UC-10 — Initialize business configuration

**Goal:** Establish the minimum business context needed before configuration or scheduling.

**Preconditions:** A trusted setup operation is available to an authorized setup operator; an initial owner identity can be established through the authentication integration.

**Main flow:**
1. Supply the business name or identity, valid business time zone and supported currency.
2. Establish the initial authenticated owner identity and business-scoped administrative access.
3. Validate and initialize the business and its owner access as one logically consistent operation.
4. Enable service and provider configuration for the initialized business.

**Alternatives:** Reject invalid time zones, currency values, unauthorized setup and inconsistent initialization. A failed setup must not leave a usable business without owner access. No unauthenticated caller may claim an existing business. Changes to time zone or currency after appointments exist require an explicit future policy; do not silently reinterpret historical bookings.

**Postcondition:** The initialized business has a valid scheduling context and owner access; no appointments are created.

**Acceptance criteria:**
- UC-10.AC1: Valid setup establishes a business with identity, time zone, currency and initial owner access.
- UC-10.AC2: Invalid or unauthorized initialization makes no usable partial business or unauthorized owner assignment.
- UC-10.AC3: Setup cannot overwrite or claim an existing business without authorization.
- UC-10.AC4: Scheduling and administrative operations use the initialized business context; existing appointment terms are not silently reinterpreted.

## UC-11 — Manage service providers

**Goal:** Maintain the provider records needed for service eligibility and scheduling.

**Preconditions:** Initialized business and actor with provider-management permission.

**Main flow:**
1. Create a provider with a display identity and active/inactive state, or select an existing provider to edit.
2. Validate and save the provider in the correct business context.
3. Configure service eligibility and working hours through UC-01 and UC-02.
4. Activate or deactivate the provider as needed. Only active, eligible providers with available working intervals are bookable.

**Alternatives:** Reject invalid or unauthorized changes. Before deactivation that would invalidate future confirmed bookings, require their resolution. Preserve referenced provider records and historical appointment details; deactivation does not automatically revoke staff login access. Staff access remains separately managed in UC-09.

**Postcondition:** Provider records and availability for new bookings reflect authorized configuration without losing appointment history.

**Acceptance criteria:**
- UC-11.AC1: Authorized staff can create and edit a provider in their business.
- UC-11.AC2: An inactive provider cannot be selected for a new booking; activation alone does not establish eligibility or working hours.
- UC-11.AC3: Deactivation conflicting with a future confirmed appointment is rejected until resolved.
- UC-11.AC4: Provider changes preserve historical appointment data and do not silently grant or revoke staff access.

## UC-12 — Retrieve appointment details

**Goal:** Allow a customer or authorized staff member to retrieve the details of an existing appointment.

**Preconditions:** A valid appointment exists; the requester has appointment-scoped customer access or appropriate business-scoped staff permission.

**Main flow:**
1. Present or establish authorized access to the appointment through the application's secure access mechanism.
2. Verify the appointment scope, current authorization and correct business context.
3. Return the booked service, provider, scheduled times, recorded price and status, plus available management actions.
4. Permit rescheduling or cancellation only through UC-05 and UC-06 if their rules are satisfied.

**Alternatives:** Reject missing, invalid, expired or unauthorized access without disclosing private appointment details or whether an inaccessible appointment exists. Terminal appointments may be viewed with valid access but cannot be changed through ordinary booking operations. Credential delivery, recovery and contact verification mechanisms remain open; no notification integration is required.

**Postcondition:** The authorized actor can view the permitted appointment details without modifying the reservation.

**Acceptance criteria:**
- UC-12.AC1: An authorized customer can retrieve their appointment details and current status.
- UC-12.AC2: Invalid or unauthorized access reveals no private details or existence of an inaccessible appointment.
- UC-12.AC3: Retrieved management actions reflect current appointment status and applicable authorization; mutations recheck the rules.
- UC-12.AC4: Retrieval makes no change to appointment state or reserved capacity.

## Cross-use-case synthetic scenarios

| Scenario | Expected result |
| --- | --- |
| A 30-minute appointment occupies 10:00–10:30; another starts at 10:30. | No overlap, assuming otherwise valid availability. |
| A 45-minute service starts at 11:30, but a provider break begins at 12:00. | Reject or do not offer the time. |
| Two customers concurrently request 10:00 for the same provider and duration. | At most one succeeds. |
| Two eligible providers are free at the same time. | One appointment per provider is allowed. |
| A customer attempts to move an appointment to an occupied interval. | Reject; retain the original booking. |
| An owner tries to add time off over a future confirmed booking. | Reject schedule change until the booking is resolved. |
| An unauthorized visitor attempts to view or cancel another customer's appointment. | Deny without exposing private appointment details. |
| A cancellation commits while a reschedule is in progress. | No resurrection; preserve the committed terminal state and release capacity. |
| An authorized staff member requests an immediate walk-in. | Assign start from the trusted clock at commitment; reject if the interval cannot fit. |
| A setup request has invalid owner information. | Reject without leaving a usable ownerless business. |

## Deferred capabilities and decisions

Multi-service or multi-provider appointments, processing intervals, independent resource capacity, group sessions, recurrence, auto-allocation, additional buffers, custom cancellation windows, waiting lists, full CRM, payment and notification integrations, advanced analytics, and retrospective corrections are outside this proposed initial baseline. They remain possible extensions, not prohibited future functionality.

Exact access-management mechanism (including initial setup, customer credential delivery and recovery), slot increments, booking horizon, customer contact verification, policy configuration, rules for changes to business time zone/currency, and persistence/concurrency implementation remain open. The second reference application's industry and specific differences will be decided separately.

## Next deliverable

Derive uniquely identified functional requirements from the use cases and acceptance criteria. Then define domain entities, lifecycle transitions, invariants, and module boundaries. Founder approval of this proposal is sufficient to proceed; no external research gate applies.
