# Default app experience and UI foundation

**Status:** Accepted for Phase 6 implementation by the founder on 13 December 2026. · [Phase 6](ROADMAP.md#phase-6-ui-foundation-and-template-experience) · [Tracking issue](https://github.com/imriShCodeArt/barber-shop/issues/99)

Start with a fresh app, configure a business and leave the theme and source untouched. Could a customer book on a phone, a staff member run a busy day and an owner finish setup without someone explaining the interface? That is the first test. Rebranding comes second.

This document details the [product specification](PRODUCT_SPEC.md#default-experience). The [domain model](DOMAIN_MODEL.md) governs which actions are allowed. The [package guide](packages/ui/README.md) lists the implemented exports. No booking policy is decided here.

## Visual design and navigation

- **One identity, two layouts.** Lead with the business name. Give customers a focused path with room to compare options. Give staff a compact workspace with the date, filters and frequent actions close together. Both use the same type scale, colour roles, spacing, surfaces, corner shapes, icons and interaction states.
- **A website before a workflow.** The customer root is a real business homepage, not the first field of the booking form. It introduces the business, presents configured services and useful booking guidance, and supports browsing through visible navigation and page sections. Booking has its own destination. The untouched template must not invent testimonials, awards, opening times, addresses or contact details that the business did not configure.
- **Make the next action obvious.** Use a clear type hierarchy and spacing to group related information. Reserve strong accent colour for the main action and selected choices. Separate destructive choices from routine actions. The design must work with the configured business details alone, without a logo, photographs, sample appointments or promotional copy.
- **Keep people oriented.** Use meaningful page titles, landmarks, a visible current location and a clear way back. Customers can move among home, services, booking and their account. Staff can switch between the schedule, settings and their account; owners can also reach access management. On a phone, keep the current task and summary reachable without covering fields or focus. On wider screens, put related information side by side, such as the booking summary beside the choices or appointment detail beside the agenda.
- **Design for real content.** Long names, translated labels, prices and time zones must remain readable. Use consistent time alignment and text labels for statuses. Check light and dark themes, visible selection, hover, focus, disabled and pending states. Respect reduced motion.
- **Design for recovery.** Distinguish no data from a failed request. Say what changed, what was saved and how to continue. Associate errors with fields, keep valid input, announce updates and return focus to a useful place after a dialog or action. Never rely on colour, hover, dragging or a disappearing notice alone.

## Reusable UI foundation

The [UI package](https://github.com/imriShCodeArt/barber-shop/issues/79) supplies reusable behaviour and presentation. These groups describe what a developer should be able to build, not one required export per item.

- **Structure and navigation:** responsive sections, page headings, navigation items with current state, action bars, progress and summaries.
- **Controls and feedback:** buttons, labelled inputs and choices, help and validation, alerts, loading and empty states, confirmation and accessible detail panels.
- **Customer tasks:** comparable service and staff choices, date and time selection, editable booking summary, contact form, confirmation and appointment lists and details.
- **Management tasks:** day navigation, staff filters, agenda and status displays, contextual appointment actions, grouped settings fields, working intervals and conflict lists.

Use the same patterns for the same interaction. For example, the appointment summary can present a pending choice, a confirmed visit or a proposed move. The app supplies formatted values, labels and actions appropriate to each context. The component does not infer permission or availability.

The [template](https://github.com/imriShCodeArt/barber-shop/issues/78) supplies the business identity, routes, destinations, page composition, data and actions. Show each shared pattern in a working flow. Keep one-off layouts local. A developer can follow the examples to change the theme, override text or replace a single part without adopting an entire page or editing a package.

## Customer journey

[Customer workflow issue](https://github.com/imriShCodeArt/barber-shop/issues/101)

1. **Discover.** Land on a polished homepage where browsing does not begin a booking. Introduce the configured business, show offered services with price and duration, explain the booking path and provide useful navigation among home, services, booking and account access. A service call to action may carry that choice into the booking page. Make booking as a guest easy to find. Keep sign-in, sign-up and returning to an account available without making them prerequisites. When booking is unavailable, keep the website useful and explain that clearly.
2. **Choose.** Show eligible staff, date and available times in the business time zone. Show progress and selected details. Let the customer revisit an earlier choice. Refresh affected options, clearing invalid selections while keeping usable input. When a day is full, offer a way to change the day or staff member.
3. **Review and book.** Collect a name and one contact method. Show service, staff, local date and time, time zone, duration and price before confirmation. Make corrections easy. Indicate submission progress. If the time is taken, explain why and offer refreshed options without losing contact details. Retrying the same attempt must not create another appointment.
4. **Return.** Show the confirmed terms and a direct way to manage the visit. Help guests save their private link; do not promise an email. Signed-in customers can find upcoming visits, start a booking from an empty account and sign out.
5. **Change a visit.** Compare the original and proposed visit before rescheduling. Preserve agreed terms. Explain and confirm cancellation, then show the resulting status. When a link or appointment is unavailable, give a safe next step without exposing other bookings.

## Management workspace

[Staff and owner workflow issue](https://github.com/imriShCodeArt/barber-shop/issues/100)

1. **Start a shift.** Open on today in the business time zone. Move to the previous or next day, jump to a date, return to today and filter by staff. Make the active filter obvious and easy to clear. Distinguish an empty day, no matching appointments and incomplete setup.
2. **Run the schedule.** Show time, customer, service, staff and status at a glance. Open details and actions from the entry. Start a phone or walk-in booking in context. After a move, cancellation or attendance update, retain the day and filter and restore focus. If the entry left the view, explain where it went.
3. **Configure the business.** Guide the owner from activation into setup. Give business and policy, services, team and assignments, weekly hours and breaks, time off and closures clear entry points. Show current values, changes and save results together. Explain locked settings. If a change conflicts with confirmed visits, identify the affected visits and provide a path to resolve them and retry.
4. **Manage access.** Distinguish bookability from sign-in access. Only owners see access controls. Identify the staff member, account and role when granting or removing access. Confirm consequences and explain a rejected last-owner change. A denied page provides an appropriate way back.

## Acceptance checks

Record results in the [standalone review](https://github.com/imriShCodeArt/barber-shop/issues/102). Use made-up data. Keep private links, credentials and personal information out of screenshots and reports.

1. **Defaults first.** Follow the [delivery guide](DELIVERY.md) outside the workspace using published packages. Record the revision, versions and time to a first booking. No source edits, extra design setup or required assets. The under-ten-minute deployment target still applies to the first booking, not to the full review.
2. **Walk the journeys.** Start from the homepage rather than a hidden booking URL, the guest link or the owner setup link. Browse the services before choosing to book, then complete the steps above without coaching or manually entering hidden routes. Include an empty account, a fully booked day, a taken slot, a failed submission, a busy schedule, conflicting hours and restricted access. Check the outcome, retained input and next action after each interruption.
3. **Review the screens.** Capture the homepage, booking, confirmation, schedule and settings on a phone-sized and a desktop viewport in light and dark themes. Include a recovery state in each area. Check alignment, hierarchy, navigation, long text, touch use and zoom. No clipped actions, obscured focus or page-wide sideways scrolling.
4. **Verify accessibility.** Target WCAG 2.2 AA. Test keyboard-only completion, screen-reader announcements, labels, focus movement, contrast and reduced motion. Record the browser and assistive technology. Add automated browser and accessibility checks for the components and integrated flows; scans alone cannot establish usability.
5. **Prove reuse.** After recording the defaults, change only the theme and verify both layouts. Separately override text and replace one component. Repeat the affected journeys and verify an existing app can take a compatible package upgrade without source edits. Record friction and retest blockers before the [two live deliveries](ROADMAP.md#phase-7-first-delivered-apps).
