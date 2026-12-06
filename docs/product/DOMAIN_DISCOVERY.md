# Domain Discovery

**Status:** Research proposal — not an approved requirements or architecture baseline.
**Related:** [Issue #5](https://github.com/imriShCodeArt/barber-shop/issues/5), [Project specification](../../PROJECT_SPEC.md), [Use cases](USE_CASES.md).

## Objective and method

Identify reusable operational workflows and variation points across appointment-based businesses. This initial desk research uses the project scope and publicly documented scheduling software capabilities. Product capabilities show that these patterns exist; they do not establish their frequency, importance, or necessity for a particular business. Industry examples and classifications below are hypotheses, not interview findings.

## Cross-industry scenarios

| Business | Typical booking hypothesis | Variation to investigate |
| --- | --- | --- |
| Barber shop | One customer, one eligible barber, one service | Walk-ins, staff choice, add-ons |
| Beauty salon | Individual or multi-service visit | Sequencing, processing intervals, multiple staff |
| Nail salon | Individual appointment | Add-ons and duration variations |
| Massage studio | Individual treatment | Rooms, equipment, turnover buffers |
| Personal trainer | Individual or group session | Capacity, recurring sessions |
| Consultant | Individual meeting | Remote appointments, calendar conflicts |

## Initial capability classification

| Capability | Proposal | Rationale / question |
| --- | --- | --- |
| Service catalog, duration and pricing | Core | Common service definition; validate fixed versus variable quotes. |
| Staff eligibility and availability | Core | Match provider qualifications and time; support a sole provider without special cases. |
| Booking, rescheduling and cancellation | Core | Shared appointment lifecycle. |
| Conflict prevention | Core | Preserve scheduling consistency across concurrent requests. |
| Minimal customer identification | Core candidate | Support appointments without committing to full CRM or mandatory customer accounts. |
| Authentication integration and staff authorization | Core | Protect management operations and customer access. |
| Booking windows, cancellation cutoffs, buffers | Configurable candidate | Policies vary between businesses; validate the minimum needed for the barber MVP. |
| Provider choice or automatic assignment | Configurable candidate | Compare explicit choice with allocation among eligible providers. |
| Independent rooms, chairs and equipment | Extension candidate | Investigate shared capacity beyond a provider's calendar. |
| Multi-service or multi-provider visits | Extension candidate | Model sequencing, parallel work and processing intervals separately from MVP commitments. |
| Group capacity and recurring bookings | Extension candidate | Distinct scheduling semantics; defer pending demand. |
| Payment processing, notifications, waitlist, advanced analytics, full CRM | Later exploration | Outside proposed minimum; payment, notifications and advanced analytics are explicitly outside current MVP scope. |

## Proposed minimum scheduling hypothesis

A customer or authorized staff member requests a service with an eligible provider for a permitted interval. Availability is computed from working hours, exceptions, relevant constraints and existing bookings. A booking is only confirmed if constraints still hold at the point of commitment, including concurrent attempts. Rescheduling must not discard the old reservation if the replacement fails. Cancellation releases occupied capacity according to applicable policy.

This is a conceptual hypothesis, not an API, persistence model, state machine, or mandatory UI flow. Do not assume a fixed stack, database, tenant model, or that all appointment variants share identical scheduling semantics.

## Evidence from existing products

- [Square Appointments features](https://squareup.com/us/en/appointments/features): processing intervals, waitlists, cancellation-related payment policies.
- [Square Appointments plans](https://squareup.com/us/en/appointments/pricing): resource scheduling, staff calendar controls.
- [Fresha appointment creation](https://www.fresha.com/help-center/knowledge-base/calendar/101221-create-appointments-1): eligible-provider assignment and extra time.
- [Fresha online booking](https://www.fresha.com/help-center/knowledge-base/online-presence/102398-learn-how-clients-book-appointments-online): multiple services and provider selection.
- [Fresha service sequences](https://www.fresha.com/help-center/knowledge-base/catalog/74-set-services-to-book-in-sequence): configurable order of booked services.
- [Acuity availability and calendars](https://help.acuityscheduling.com/hc/en-us/articles/16676883635725-Managing-availability-and-calendars): capacity constraints for shared resources.
- [Acuity appointments and classes](https://help.acuityscheduling.com/hc/en-us/articles/29338604120717-Setting-up-appointments-and-classes): individual and group scheduling.
- [Calendly event types](https://calendly.com/help/event-types-overview): one-to-one, collective, group and rotating-host patterns.

Reviewed 2026-12-06. These references are evidence of documented features, not evidence that every business needs them or that their implementation should be copied.

## Primary research plan

Recruit a small purposive sample of owners, staff and customers from barber shops and adjacent industries through appropriate project channels. Seek consent, avoid collecting identifying customer information, and record anonymized workflows or synthetic examples. Suggested initial coverage: two barber shops of different sizes and one business in each of at least two adjacent segments; expand if findings materially differ.

Ask participants:

1. Walk through the last ordinary booking from request to completion. Who initiates and changes it?
2. Which booking channels are used, and how do staff reconcile them?
3. How do duration, price and provider eligibility vary by service?
4. What prevents a booking: staff hours, breaks, existing appointments, rooms, equipment or other rules?
5. What happens when customers cancel, reschedule, arrive late or fail to attend? Who can override a rule?
6. When do multiple services, staff, resources, repeat sessions or capacity matter?
7. Which exceptions happen frequently, and which cause the most operational friction?
8. Which functions are essential for a first usable application, and which can wait?
9. What information and permissions do customers, staff and owners need?

Record business type, participant role, workflow, observed evidence, frequency estimate (if known), severity, exceptions, and candidate requirement. Keep unknowns explicit; distinguish reported behavior from observation. Do not treat a small sample as statistically representative.

## Open questions

- Is one provider and one service per appointment sufficient for the first reference application?
- Must the MVP allow guest booking, staff-created bookings, or both?
- What customer information is necessary to book and manage an appointment?
- Are service durations and prices fixed, provider-specific or adjusted at booking time?
- Are buffer times and assignment policies essential at launch?
- What counts as a scheduling conflict when a business has limited chairs, rooms or equipment?
- Which lifecycle states and staff permissions are needed?
- Which adjacent business should be the second independent reference application?

## Exit criteria

- Validate or explicitly flag assumptions with business workflow evidence.
- Identify common and configurable behaviors, and defer unsupported extensions.
- Review the use-case proposal and prioritize MVP requirements with the founder.
- Use the findings to inform functional requirements and domain modeling.
- Evaluate the experimental draft branch against the resulting requirements; do not adopt its technology or merge it wholesale by default.
