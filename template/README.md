# Rails app

This directory is the skeleton of the Rails template. Each source directory has a readme and a placeholder. The working template is on [main at v0.1.2](https://github.com/imriShCodeArt/barber-shop/tree/v0.1.2/template).

Replace a placeholder with the first real module in that directory, then delete the placeholder. From the repository root, `node scripts/write-skeleton.mjs` recreates a missing readme or placeholder and will not overwrite a file that is already there.

The layout is the one in [Architecture](../ARCHITECTURE.md#a-delivered-apps-repository):

- `app` — pages, server actions and the theme in `globals.css`
- `di` — `container.ts`, `types.ts` and one module per area
- `drizzle` — this app's client, schema and migrations
- `scripts` — migrate, setup, seed, owner bootstrap and browser tests
- `src` — entities, use cases, interfaces, infrastructure and controllers
- `tests` — unit tests that mirror `src`, database tests, browser tests and the UI fixture
- `config.ts` — session and locale constants

Booking rules stay in `@clearweb/rails`. This app holds sign-in, pages, controllers and the theme. The default locale is Hebrew, right to left, and English stays available.

`setup.example.json` is the example passed to `scripts/setup.ts` once that command exists. Copy it to `setup.local.json` for a local database, and keep the local file, the database URL and the owner link out of Git.

The original template is available under the [Apache License 2.0](https://github.com/imriShCodeArt/barber-shop/blob/main/LICENSE).
