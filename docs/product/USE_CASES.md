# Use Cases

**Status:** Initial assumption-driven proposal; pending founder approval.

Purpose: document actors, goals, workflows, exceptions, and variations across appointment-based businesses. See [Domain Discovery](DOMAIN_DISCOVERY.md) for the generic scope, cross-industry scenarios, and working assumptions.

See [issue #5](https://github.com/imriShCodeArt/barber-shop/issues/5) and [issue #3](https://github.com/imriShCodeArt/barber-shop/issues/3). Use anonymized or synthetic examples and mark assumptions explicitly.

## Candidate use cases

The following are proposed workflow anchors, not final functional requirements. Use these generic workflow anchors to derive initial requirements and acceptance criteria. Founder review, not external research, is the gate for scope approval.

| ID | Actor | Goal | Expected outcome / exception to address |
| --- | --- | --- | --- |
| UC-01 | Owner or authorized staff | Configure services and eligible providers | Available offerings reflect duration and price rules. |
| UC-02 | Owner or authorized staff | Configure working hours and exceptions | Availability reflects breaks, holidays and time off. |
| UC-03 | Customer | Discover available appointment times | Only eligible times are offered; stale results are handled on confirmation. |
| UC-04 | Customer or authorized staff | Book a service | One valid appointment is created; conflicting requests cannot both consume the same exclusive capacity. |
| UC-05 | Customer or authorized staff | Reschedule an appointment | A valid replacement is secured; a failed attempt preserves the existing appointment. |
| UC-06 | Customer or authorized staff | Cancel an appointment | Authorized cancellation releases capacity, subject to applicable policy. |
| UC-07 | Staff | Record a walk-in or phone booking | Manual bookings are subject to the same scheduling constraints. |
| UC-08 | Staff | Review daily appointments and record outcomes | Staff see permitted appointments and record outcomes; exact states remain open. |
| UC-09 | Owner | Control staff access | Management actions require appropriate authorization. |

## Deferred scenario candidates

Multi-service visits, processing intervals, independent resources, group sessions, recurring bookings and automatic provider allocation are deferred extension candidates for later evaluation. Payment and notification workflows are outside the initial MVP scope.

Full use-case specifications (preconditions, main flow, alternatives, postconditions, acceptance criteria) can be developed immediately from predictable behavior and documented assumptions.
