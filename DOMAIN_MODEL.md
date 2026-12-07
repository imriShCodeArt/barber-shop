# Domain Model

**Status:** Preliminary conceptual sketch from [PRODUCT_SPEC.md](PRODUCT_SPEC.md); not an accepted schema or API.

| Concept | Responsibility |
| --- | --- |
| Business | Identity, time zone, currency; scope of configuration and access. |
| Service | Name, fixed price/duration, active status. |
| Provider | Display identity, active status; eligibility for services. |
| Schedule | Provider's recurring working intervals and date-specific exceptions. |
| Customer | Minimal name and contact information; appointment association, not necessarily a registered account. |
| Appointment | Business, customer, one provider, ordered appointment services, time interval, status and booking channel. |
| AppointmentService | A selected service within an appointment, with order and booked price and duration. |
| Staff access | Authenticated identity, business-scoped role/permissions; independent of provider eligibility. |

A business has services, providers, appointments and staff access. Providers and services have a many-to-many eligibility relationship. Each appointment associates one customer and one provider in its business, and contains one or more ordered AppointmentService items. Each item references one service in the same business; the provider must be eligible for all selected services. Total duration and price are derived from the booked item terms. The provider is reserved continuously for the full sequential duration. Availability is derived from effective schedules and occupied intervals, not necessarily a persisted entity.

Lifecycle: Confirmed → Cancelled / Completed / No-show. Rescheduling retains Confirmed and appointment identity. Terminal states do not transition through normal booking operations.

Invariants and acceptance checks live in the product specification. In particular, no overlapping occupied intervals for a provider, no unauthorized business or appointment access, and no silent changes to individual booked service terms or their order. Validate the conceptual relationships, identity/access boundaries and lifecycle before implementation ([issue #2](https://github.com/imriShCodeArt/barber-shop/issues/2)). Persistence, tenancy, credential representation and exact types remain undecided.
