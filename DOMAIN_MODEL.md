# Domain Model

**Status:** Draft for founder review.

This document names the things a delivered app works with and the rules between them. It follows [What a delivered app does](PRODUCT_SPEC.md#what-a-delivered-app-does) in the product specification. It is not a database schema or an API.

A delivered app serves exactly one business, so nothing here is shared between businesses.

## Concepts

| Concept | What it is |
| --- | --- |
| Business | The business the app serves: name, time zone, currency and booking policy. There is one per app. |
| Booking policy | Two settings: the slot interval (the step between offered start times) and the booking window (how many days ahead customers can book). |
| Service | Something a customer books: name, price, duration, and whether it is currently offered. |
| Staff member | A person who works at the business: name, whether they are active, and whether customers can book them. |
| Service assignment | A record that a staff member performs a service. |
| Working hours | A staff member's weekly hours and breaks, in the business's local time. |
| Time off | A period when one staff member is unavailable. |
| Closure | A period when the whole business is closed. |
| Customer | A person who books: name and one contact method (email or phone). |
| Appointment | One customer's booking of one service with one staff member at one start time. It keeps the price and duration agreed when it was booked. |
| Account | A sign-in identity. It can belong to a staff member, to a customer, or to both. |
| Guest link | A private link that lets a customer without an account view, reschedule or cancel one appointment. A signed-in customer can save that appointment to their account by presenting the same link. |

## Relationships

```mermaid
erDiagram
    STAFF_MEMBER ||--o{ SERVICE_ASSIGNMENT : performs
    SERVICE ||--o{ SERVICE_ASSIGNMENT : "is performed by"
    STAFF_MEMBER ||--o{ WORKING_HOURS : works
    STAFF_MEMBER ||--o{ TIME_OFF : takes
    CUSTOMER ||--o{ APPOINTMENT : books
    STAFF_MEMBER ||--o{ APPOINTMENT : serves
    SERVICE ||--o{ APPOINTMENT : "is booked as"
    APPOINTMENT ||--o{ GUEST_LINK : "is opened by"
    ACCOUNT |o--o| STAFF_MEMBER : "signs in as"
    ACCOUNT |o--o| CUSTOMER : "signs in as"
```

Closures and the booking policy apply to the whole business, so they are not shown.

## Availability

A start time is offered to a customer when all of these are true:

1. The service is offered, and the staff member is active, bookable and assigned to that service.
2. The whole appointment, from its start to its start plus the service duration, lies inside the staff member's working hours and outside breaks, time off and closures.
3. It does not overlap another appointment of the same staff member.
4. The start is on the slot grid, in the future, and inside the booking window.

Two appointments of the same staff member overlap when each starts before the other ends. Appointments that end and start at the same moment do not overlap. Cancelled appointments do not count.

Showing a start time reserves nothing. Every check runs again when the customer confirms.

Bookings that staff add for phone and walk-in customers are not limited to the slot grid or the booking window. Every other check applies to them.

## Appointment lifecycle

| From | To | Who | When |
| --- | --- | --- | --- |
| (new) | Confirmed | Customer or staff | At booking |
| Confirmed | Cancelled | The customer or staff | Before the start time |
| Confirmed | Completed | Staff | At or after the start time |
| Confirmed | No-show | Staff | At or after the start time |

Cancelled, Completed and No-show are final.

Rescheduling keeps the appointment Confirmed and changes its start time, its staff member, or both. It is allowed only before the current start time. The new time passes the same availability checks, ignoring the appointment's own current slot. The service, price and duration stay as agreed. To change the service, the customer cancels and books again.

## Rules

**Agreed terms**

- An appointment copies the service's price and duration when it is booked. Later edits to the service do not change it.
- Withdrawing a service or deactivating a staff member stops new bookings. It does not cancel existing appointments.

**Schedule changes**

- A change to working hours, time off or closures is rejected while a confirmed appointment would fall outside the new hours. The app lists those appointments so staff can move or cancel them first.
- Nothing is cancelled or moved automatically.

**Time**

- An appointment's start is stored as an exact moment in time. Working hours, time off and closures are entered in the business's local time.
- A local time that a daylight-saving change skips or repeats is not offered as a start time.
- The business's time zone and currency cannot change after the first appointment exists.

**Simultaneous and repeated requests**

- When two requests try to book overlapping times with the same staff member, exactly one succeeds.
- Sending the same booking twice, for example after a double click or a retry, creates one appointment.

**Access**

- A customer with an account sees and changes only their own appointments.
- A guest sees and changes only the appointment whose guest link they hold. The link contains a secret that cannot be guessed, and the app stores only a hash of it.
- A guest's appointments are not attached to an account because an email or phone number matches.
- A signed-in customer can save one guest appointment to their account by presenting that appointment's guest link. The first account to save it keeps it. Another account cannot take it, even with the same link. Saving it again from the same account changes nothing.
- Saving the appointment does not change its service, staff member, time, price, duration or status. If the account has no customer record yet, the guest customer becomes that account's customer. If the account already has a customer record, only this appointment moves to that record and staff then see that customer on the visit, because an appointment does not store a separate copy of the name. The account customer's name and contact details stay as they are. The guest link still opens the appointment.
- A staff member who can sign in sees and manages all appointments, customers, services, staff members and schedules.
- The owner can also give and remove staff access. The business always has at least one owner.
- Being bookable and being able to sign in are separate. A staff member can have either without the other.

## Simplifications in the first version

- An appointment has one service. A combination, such as a haircut with a beard trim, is set up as a service of its own.
- A service has one price and one duration, whichever staff member performs it.
- There are two staff roles: owner and staff.

Everything listed under [Out of scope for the first version](PRODUCT_SPEC.md#out-of-scope-for-the-first-version) is also left out of this model.
