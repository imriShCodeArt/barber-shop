# Barbershop platform

A Turborepo for independent barbershop websites that share one booking and administration system.

`apps/` holds what makes each shop different: name, copy, theme, navigation, and which sections are turned on. `packages/` holds what should improve every shop at once: scheduling, data access, booking, admin, and the design system.

This repository is the MVP. It ships the template shop and the packages that template needs. Payments, loyalty, notifications, and a client generator come later, when a second shop actually needs them.

## Layout

```text
apps/template          Northline Barbers, the starting Next.js app
packages/core          Business rules and repository interfaces
packages/database      Prisma schema and repository implementations
packages/auth          Roles, permissions, passwords, signed sessions
packages/booking       Booking wizard and booking service
packages/admin         Shop administration screens
packages/ui            MUI theme and small shared components
packages/sections      Marketing sections and hero variants
packages/eslint-config
packages/typescript-config
```

`@barbershop/core` does not import Prisma. `@barbershop/database` implements the repository interfaces from core. The template uses those interfaces through an in-memory store until `DATABASE_URL` is set, then it uses Postgres.

## Run the template

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The public site, `/book`, and `/admin` all read the same shop. Booking a chair updates the admin book for the life of the dev server. Without a database, that data lives in memory.

## Use a database

```bash
cp packages/database/.env.example packages/database/.env
cp apps/template/.env.example apps/template/.env
pnpm --filter @barbershop/database db:migrate
pnpm --filter @barbershop/database db:seed
```

Seeded owner for Northline Barbers: `hello@northline.example` / `northline`.

Set `DATABASE_URL` in `apps/template/.env` as well. The template switches from memory to Prisma when that variable is present.

## A new shop

A future `pnpm create-client barber-shop-d` command should copy `apps/template` to `apps/barber-shop-d` and point its dependencies at the workspace packages. Until that generator exists, copy the template and change `src/config`. Shop-specific work stays in the app. A fix in `@barbershop/booking` reaches every shop on its next deploy.
