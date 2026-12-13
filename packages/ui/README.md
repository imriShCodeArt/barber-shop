# `@clearweb/rails-ui`

Styled React components from Rails by Clear Web IL for booking and viewing appointments. The template already includes this package.

Import components from `@clearweb/rails-ui` and load `@clearweb/rails-ui/styles.css` once in the app's root layout. The stylesheet is built with Tailwind when the package is built. Apps do not need to configure Tailwind or scan package files to use it.

## How the template uses the package

- [Customer booking](https://github.com/imriShCodeArt/barber-shop/blob/main/template/app/booking-form.tsx) composes the four pickers inside `BookingForm`. The app loads options, preserves the booking attempt across retries and displays the confirmed appointment.
- [The staff schedule](https://github.com/imriShCodeArt/barber-shop/blob/main/template/app/staff/page.tsx) passes formatted entries, an app-owned filter destination and per-appointment actions to `StaffSchedule`. The app decides where to navigate and how to submit an action.

These examples share a theme and use only public exports. The [Phase 6 proposal](https://github.com/imriShCodeArt/barber-shop/issues/99) covers a broader foundation for navigation, controls, feedback and appointment workflows. The reference below describes the **shipped API**, not proposed components.

## Public components

The package exports the matching `*Props` types. Option values and appointment IDs are opaque strings. Pass display strings already formatted for your locale (including prices, durations, dates, time zone and status labels). The components contain no booking rules, call no APIs, and do not read the app's session or database.

- `ServicePicker`: `options` have `value`, `label` and optional `details`. Pass `value`, `onChange(value)` and optionally `name` and `disabled`. Uses a native radio group.
- `StaffPicker`: same selection props, with `value` and `label` on each option.
- `DatePicker`: controlled `value` and `onChange(date)` use `YYYY-MM-DD` or `''`. It takes optional `name`, `min`, `max`, `disabled` and `timeZone`.
- `TimeSlotPicker`: same selection props as `StaffPicker`, with options inside `state: { status: 'ready', options }`. Other states are `{ status: 'idle' }`, `{ status: 'loading' }` and `{ status: 'error', message }`. Keep it mounted from `idle` so a screen reader can announce availability changes. The app decides when and how to fetch times.
- `BookingForm`: supply pickers as `children` and handle `onSubmit` in the app. Supplying `contact` shows `name`, `email` and `phone` fields; the app can pass an email default, account note flag and field length hints. Supplying `summary` shows the summary and submit button. `pending` disables the contact fields and submit button; pass it separately to the pickers if they should also be disabled. Pass a display-ready `error` to announce submission errors. The app owns validation beyond the native field constraints, the submit action and the result.
- `StaffSchedule`: takes display-ready `appointments` (`ScheduleEntry[]`). Optional `filters` render a GET form that submits `date` and `staff` to `filters.action`; include the chosen values, staff options and any filter error. Pass each row's optional `actions` as a React node to keep rescheduling, cancellation and attendance in the app. Pass `anchorId` to link directly to a row. The view renders row titles as `h3`, under the app's schedule section heading.
- `AppointmentDetails`: a description list for `service`, `staff`, `day`, `startTime`, `endTime`, `duration`, `price` and optional `status`.

The booking form and pickers belong inside a client component in Next.js because their callbacks run in the browser. The schedule and appointment details can render on either server or client.

## Copy and component replacement

Each component accepts its own optional `messages` object with English defaults. Override any subset, including radio legends, field labels, buttons, empty states and live announcements. Message functions let you reorder interpolated data; for example, `TimeSlotPicker` accepts `` messages={{ available: count => `${count} openings` }} `` in JSX. App-supplied data, errors, summaries and action slots are already under the app's control. The browser controls its own date picker labels and native validation messages.

To replace a component, change its import in the template. For example, replace the `ServicePicker` import in `app/booking-form.tsx` with an app component accepting `ServicePickerProps`:

```tsx
import type { ServicePickerProps } from '@clearweb/rails-ui';

export function ServicePicker({
  options,
  name,
  value,
  onChange,
  disabled,
  messages,
}: ServicePickerProps) {
  return (
    <label>
      {messages?.legend ?? 'Service'}
      <select
        name={name}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        <option value="">Choose a service</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.details ? `${option.label} · ${option.details}` : option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
```

The other pickers, form, controllers and server actions do not change. To remove the package entirely, replace its rendered components and remove the stylesheet import and dependency. The logic packages do not use `ui`.

## Theme

Edit `app/globals.css` in a delivered app. The shipped theme covers both the app and these components. Change both the default and dark colour values when adapting the palette. These CSS custom properties are the theme API:

- `--background`, `--foreground`: surface and text. `--card`, `--card-foreground` style the template's cards.
- `--primary`, `--primary-foreground`: selected choices and primary actions.
- `--accent`, `--accent-foreground`: hover surfaces and their text.
- `--muted`, `--muted-foreground`: quiet surfaces and secondary text.
- `--destructive`, `--success`: error and success text.
- `--border`, `--input`, `--ring`: decorative borders, control outlines and keyboard focus.
- `--font-body`: body font stack. `--space-unit`: base length for padding and gaps. `--radius`: base corner radius; smaller controls derive their radius from it.

Set the tokens on `:root` for the whole app. The package uses light fallback values when a token is absent. Its internal class names are not part of the public API.
