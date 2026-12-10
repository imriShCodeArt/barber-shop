# `@barber-shop/core`

Core is an in-process TypeScript library for appointment applications. It runs on Node.js 24 and does not require the reference app, a web framework, a UI library, or a database client. The package is private for now; this guide uses a tarball from a repository checkout, not a package registry.

## Try it in a separate Node application

From the monorepo root:

```text
npm ci
npm run build
npm pack --workspace @barber-shop/core
```

In another directory, install the `.tgz` that `npm pack` printed:

```text
npm init -y
npm install /absolute/path/to/barber-shop-core-0.1.1.tgz
```

Save and run this as `example.mjs` with `node example.mjs`:

```js
import { addMoney, createApplicationBoundary } from "@barber-shop/core";

console.log(addMoney("12.35", "0.65")); // 13
console.log(typeof createApplicationBoundary); // function
```

In TypeScript, import types from the same package entry point. Do not import `src/`, `dist/`, or internal domain modules directly.

## Wire a real application

Call `createApplicationBoundary(ports)` once in the server composition root. The public `CorePorts` type specifies where you supply the clock, identity, entitlement verification, credential delivery, operational store and unit of work. The barber shop runtime in `apps/barber-shop/src/index.ts` shows the PostgreSQL and local identity wiring. For example, to substitute a clock in a test while keeping the rest of the ports, pass:

```js
const app = createApplicationBoundary({
  ...ports,
  clock: { now: () => new Date("2026-12-09T12:00:00Z") },
});
```

The store and unit of work must share the same transaction context for committing use cases. Keep authorization, revision checks and scheduling rules at the Core boundary. A test double for a clock or identity provider does not replace database-level consistency tests.
