# `@clearweb/rails-ui`

On the `skeleton` branch `src` holds a readme, `placeholder.tsx`, an empty `index.ts` and a stylesheet placeholder. The components below are the public API to rebuild. The implemented package is on `main` at `v0.1.2`.

Styled React components from Rails by Clear Web IL for booking and viewing appointments. The template already includes this package.

Import components from `@clearweb/rails-ui` and load `@clearweb/rails-ui/styles.css` once in the app's root layout. The stylesheet is built with Tailwind when the package is built. Apps do not need to configure Tailwind or scan package files to use it.

## How the template uses the package

- [Customer booking](https://github.com/imriShCodeArt/barber-shop/blob/main/template/app/booking-form.tsx) composes the four pickers inside `BookingForm`. The app loads options, preserves the booking attempt across retries and displays the confirmed appointment.
- [The staff schedule](https://github.com/imriShCodeArt/barber-shop/blob/main/template/app/staff/page.tsx) passes formatted entries, an app-owned filter destination and per-appointment actions to `StaffSchedule`. The app decides where to navigate and how to submit an action.

These examples share a theme and use only public exports. Version 0.2 adds the application foundation used by the template across customer, authentication and staff pages.

## Public components

The package exports the matching `*Props` types. Option values and appointment IDs are opaque strings. Pass display strings already formatted for your locale (including prices, durations, dates, time zone and status labels). The components contain no booking rules, call no APIs, and do not read the app's session or database.

- `ServicePicker`: `options` have `value`, `label` and optional `details`. Pass `value`, `onChange(value)` and optionally `name` and `disabled`. Uses a native radio group.
- `StaffPicker`: same selection props, with `value` and `label` on each option.
- `DatePicker`: controlled `value` and `onChange(date)` use `YYYY-MM-DD` or `''`. It takes optional `name`, `min`, `max`, `disabled` and `timeZone`.
- `TimeSlotPicker`: same selection props as `StaffPicker`, with options inside `state: { status: 'ready', options }`. Other states are `{ status: 'idle' }`, `{ status: 'loading' }` and `{ status: 'error', message }`. Keep it mounted from `idle` so a screen reader can announce availability changes. The app decides when and how to fetch times.
- `BookingForm`: supply pickers as `children` and handle `onSubmit` in the app. Supplying `progress` renders `ProgressSteps`. Supplying `contact` shows `name`, `email` and `phone` fields; the app can pass an email default, account note flag and field length hints. Supplying `summary` shows the summary and submit button. `pending` disables the contact fields and submit button; pass it separately to the pickers if they should also be disabled. Pass a display-ready `error` to announce submission errors. The app owns validation beyond the native field constraints, the submit action and the result.
- `StaffSchedule`: takes display-ready `appointments` (`ScheduleEntry[]`). Optional `filters` render a GET form that submits `date` and `staff` to `filters.action`; include the chosen values, staff options and any filter error. `toolbar`, `summary` and `emptyAction` let the app supply date links, context and recovery without putting routing in the package. Pass each row's optional `actions` as a React node to keep rescheduling, cancellation and attendance in the app. Pass `anchorId` to link directly to a row and `statusTone` for a semantic visual treatment. The view renders row titles as `h3`, under the app's schedule section heading.
- `AppointmentDetails`: a description list for `service`, `staff`, `day`, `startTime`, `endTime`, `duration`, `price` and optional `status`.

The booking form and pickers belong inside a client component in Next.js because their callbacks run in the browser. The schedule and appointment details can render on either server or client.

## Application foundation

These components accept app-owned React nodes rather than importing a router, session or icon library:

- `AppShell`: responsive header, skip link and main content. Supply `brand`, `navigation` and `utilities`; use `variant="customer"` or `"staff"`. The app creates links and decides which destinations are visible.
- `PageHeader`: page title, optional eyebrow, description and actions.
- `Panel`: grouped content with a section heading, description, actions and `default`, `muted` or `accent` tone.
- `Notice`: informational, success, warning or error feedback. Set `live="polite"` for a status update or `"assertive"` for an error that must be announced.
- `EmptyState`: a title, explanation and app-supplied recovery action.
- `StatusBadge`: a compact neutral, success, warning or danger label. Always pass visible status text; tone is not the only signal.
- `ActionBar`: wraps related app-supplied links and buttons with start, between or end alignment.
- `ProgressSteps`: an ordered, labelled view of task progress. `current` is one-based and is clamped to the supplied steps. Descriptions are optional.
- `FormField`, `TextInput` and `SelectInput`: native controls with the same labels, help, validation and focus treatment as the appointment components. The app supplies constraints and validation.
- `ActionButton`: a native button with primary, secondary, ghost and danger variants. Apps that need a styled router link can supply that link through slots such as `Panel.actions` or use their own router-aware button.

`AppShell`, navigation and foundation components can render on the server. They do not decide permissions, current routes or appointment state. See the [template customer shell](https://github.com/imriShCodeArt/barber-shop/blob/main/template/app/_components/app-shell.tsx) and [staff frame](https://github.com/imriShCodeArt/barber-shop/blob/main/template/app/staff/staff-ui.tsx) for composition examples.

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
- `--destructive`, `--destructive-foreground`, `--success`: destructive surfaces, their text and success text.
- `--warning`: warning text. `--card` and `--card-foreground` style panels independently from the page background.
- `--border`, `--input`, `--ring`: decorative borders, control outlines and keyboard focus.
- `--font-body`: body font stack. `--space-unit`: base length for padding and gaps. `--radius`: base corner radius; smaller controls derive their radius from it.

Set the tokens on `:root` for the whole app. The package uses light fallback values when a token is absent. Its internal class names are not part of the public API.
