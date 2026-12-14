# Rails app

This app was built from the [Rails template](https://github.com/imriShCodeArt/barber-shop) by [Clear Web IL](https://github.com/Clear-Web-IL).

Use the [delivery guide](https://github.com/imriShCodeArt/barber-shop/blob/main/DELIVERY.md) to deploy on Vercel and Neon, initialize the first owner, and upgrade the installed Rails packages.

For local development, set `DATABASE_URL` in the environment or a gitignored `.env` file, then run `npm run db:migrate` and `npm run dev`. For a new database, copy `setup.example.json` to `setup.local.json` and run:

```sh
npm run db:setup -- setup.local.json http://localhost:3000
```

Open the one-time link privately to set the owner password. Keep the setup file, database URL, and link out of Git.

## Explore the default app

- Shared customer navigation is in `app/_components/app-shell.tsx`; the staff frame is in `app/staff/staff-ui.tsx`. Both compose `AppShell`, `PageHeader`, `Panel`, feedback and empty states from Rails UI while keeping routes and access decisions in this app.
- The customer website starts at `/` (`app/page.tsx`). It introduces the configured business, lists live services and links each one into the booking journey without requiring separate marketing content or assets.
- Customer booking is at `/book` (`app/book/page.tsx` and `app/booking-form.tsx`). The page supplies the business name and booking options. The form composes the service, staff, date and time pickers and shows the confirmed visit.
- Signed-in customers find upcoming visits at `/account`. `app/manage/[id]` handles appointment changes for accounts and guests with their private link. Sign-in, sign-up and owner setup are in `app/(auth)`.
- Staff start at `/staff` (`app/staff/page.tsx`). The schedule opens on the business-local day with previous, today and next navigation, filters and app-supplied actions. Business, services, staff and hours are under `/staff/settings`; owners manage access at `/staff/access`.

## Planned UI templates

This scaffold currently opens with the default customer site and staff schedule. The [UI template selection proposal](https://github.com/imriShCodeArt/barber-shop/blob/main/PRODUCT_SPEC.md#ui-template-selection-proposed) proposes a choice on first owner sign-in after activation. Solo Practice suits an individual practitioner, Team Studio supports customers choosing among providers, and Front Desk focuses on the next available opening and a shared reception desk. Each starts with a labeled preview. Team Studio is the first planned full experience.

## Customize the experience

1. Configure the business through setup and staff settings. You do not need to hard-code services, staff, prices or schedules.
2. Start with `app/globals.css` for branding. Set the light and dark colours, font, spacing and radius. The same tokens style customer, authentication and staff pages. `app/layout.tsx` already loads the packaged stylesheet.
3. Change headings, navigation and flow in `app`. For component copy, pass `messages` to the relevant component. The [Rails UI guide](https://github.com/imriShCodeArt/barber-shop/blob/main/packages/ui/README.md) documents the theme and shows how to replace `ServicePicker` independently.
4. Keep controller calls in the app and booking rules in the logic packages. Upgrading a package does not replace your pages, theme or sign-in code.

The original template is available under the [Apache License 2.0](https://github.com/imriShCodeArt/barber-shop/blob/main/LICENSE).
