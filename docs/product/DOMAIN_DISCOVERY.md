# Domain Discovery

**Status:** Assumption-driven MVP discovery — initial scope proposal, not an approved architecture.
**Related:** [Issue #5](https://github.com/imriShCodeArt/barber-shop/issues/5), [Project specification](../../PROJECT_SPEC.md), [Use cases](USE_CASES.md).

## Objective and method

Identify generic, predictable operational workflows and variation points across appointment-based businesses. Start with conventional appointment scheduling features and explicit, reasonable assumptions. Initial product definition and implementation do not depend on interviews, surveys, competitor research, or other external research. Use synthetic scenarios to reason about behavior and correctness. Treat industry-specific assumptions as provisional; refine them after a usable MVP exists and feedback becomes available.

## Cross-industry scenarios

| Business | Typical booking assumption | Variation to defer or consider |
| --- | --- | --- |
| Barber shop | One customer, one eligible barber, one service; online and manual booking | Add-ons and more complex appointment variants |
| Beauty salon | Individual or multi-service visit | Sequencing, processing intervals, multiple staff |
| Nail salon | Individual appointment | Add-ons and duration variations |
| Massage studio | Individual treatment | Rooms, equipment, turnover buffers |
| Personal trainer | Individual or group session | Capacity, recurring sessions |
| Consultant | Individual meeting | Remote appointments, calendar conflicts |

## Initial capability classification

| Capability | Proposal | Rationale / scope consideration |
| --- | --- | --- |
| Service catalog, duration and pricing | Core | Common service definition; start with predictable prices and durations, and defer more complex quoting. |
| Staff eligibility and availability | Core | Match provider qualifications and time; support a sole provider without special cases. |
| Booking, rescheduling and cancellation | Core | Shared appointment lifecycle. |
| Conflict prevention | Core | Preserve scheduling consistency across concurrent requests. |
| Minimal customer identification and appointment access | Core | Support contact details, appointment association and authorized retrieval without full CRM or mandatory customer accounts. |
| Business configuration and provider management | Core | Establish business context and maintain the providers required for scheduling. |
| Authentication integration and staff authorization | Core | Protect management operations and customer access. |
| Booking windows, cancellation cutoffs, buffers | Configurable candidate | Policies vary between businesses; specify only the straightforward rules needed for the initial MVP. |
| Provider choice or automatic assignment | Explicit selection in initial proposal; automatic assignment deferred | See WA-03 in [USE_CASES.md](USE_CASES.md). |
| Independent rooms, chairs and equipment | Extension candidate | Defer independent resource allocation unless required for the initial implementation. |
| Multi-service or multi-provider visits | Extension candidate | Model sequencing, parallel work and processing intervals separately from MVP commitments. |
| Group capacity and recurring bookings | Extension candidate | Distinct scheduling semantics; defer pending demand. |
| Payment processing, notifications, waitlist, advanced analytics, full CRM | Later exploration | Outside proposed minimum; payment, notifications and advanced analytics are explicitly outside current MVP scope. |

## Proposed minimum scheduling behavior

A customer or authorized staff member requests a service with an eligible provider for a permitted interval. Availability is computed from working hours, exceptions, relevant constraints and existing bookings. A booking is only confirmed if constraints still hold at the point of commitment, including concurrent attempts. Rescheduling must not discard the old reservation if the replacement fails. Cancellation releases occupied capacity according to applicable policy.

This is a proposed generic behavioral baseline, not an API, persistence model, state machine, or mandatory UI flow. Do not assume a fixed stack, database, tenant model, or that all appointment variants share identical scheduling semantics.

## Initial definition approach

- Specify the normal workflow for an individual appointment, from service and provider selection through booking, rescheduling and cancellation.
- Include predictable exceptions: overlapping bookings, changed availability, breaks, time off, cancellation and failed rescheduling.
- Use synthetic scenarios and documented assumptions to establish acceptance criteria. Do not present assumptions as observed customer behavior.
- Resolve ordinary scope questions through founder review and keep complex industry-specific variations out of the first implementation.
- Defer external research and user interviews until the MVP is usable. Feedback may then inform scope changes and prioritization; it is not a prerequisite for starting development.

## Working answers and remaining questions

The detailed [use-case specification](USE_CASES.md) supersedes the earlier discovery questions as the current behavioral proposal. Its working assumptions remain provisional until explicitly accepted by the founder.

| Earlier question | Current proposed answer |
| --- | --- |
| One provider and one service? | One of each per appointment (WA-01). |
| Guest and staff-created bookings? | Both are included (WA-05, WA-08). |
| Customer information? | Name and one contact method, with appointment-scoped access (WA-05). |
| Duration and pricing? | Fixed per service; preserve confirmed terms (WA-02). |
| Buffers and provider allocation? | Explicit provider choice; extra buffers and auto-allocation deferred (WA-03, WA-10). |
| Shared chairs, rooms or equipment? | Independent resource capacity deferred; provider overlap prevention is core (WA-01). |
| Lifecycle and permissions? | Proposed appointment statuses and business-scoped staff permissions in UC-08 and UC-09. |
| Initial business and providers? | Proposed setup and provider management in UC-10 and UC-11. |

Remaining decisions: exact secure appointment access mechanism, contact verification, booking horizon and slot increments, policy configuration, implementation of persistence and concurrency, and choice of second reference application. See the use-case specification for the current list.

## Exit criteria

- Document generic use cases and explicit working assumptions.
- Identify common and configurable behaviors and defer complex extensions.
- Review the proposed scope with the founder; no external research or user validation is required to proceed.
- Translate the agreed working assumptions into functional requirements, acceptance criteria and domain models.
- Evaluate the experimental draft branch against the resulting requirements; do not adopt its technology or merge it wholesale by default.
