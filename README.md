# Rails by Clear Web

Rails gives human developers and AI coding agents a shared way to build web apps. Like tracks guiding a train, Clean Architecture rules guide where each change belongs. Rails combines project templates, npm packages, and automated checks so developers can build new interfaces around the same business logic.

**Project status.** This branch contains the project skeleton. The workflow below describes the planned v1 experience.

## Create an app

Start with `npx @clearweb/create-rails` or run `rails new` with the CLI installed. Use the wizard or pass the same options as flags.

- **Backend only** gives you an extensible backend for a new or existing frontend.
- **Minimal Next.js** adds the Rails UI package and backend connection settings so you can compose your own pages.
- **Complete Next.js** includes working pages for your selected features and a solo or team layout.

Choose features such as booking, service management, multiple workers, and walk-ins. Pick a default language and any additional languages. The CLI checks dependencies, saves your choices in `rails.config.json`, installs packages, and guides you through local setup.

## Customize and deploy

Set your business details, replace images and copy, and adjust the theme. Build pages and sections from menus, drawers, and scheduling components. You can also install the UI package in a custom frontend. Its hooks connect to the backend using environment settings.

For example, add a time picker to a new page and reuse the booking page’s availability rules. Extend those rules with typed helpers. Local and CI checks catch changes that cross architecture boundaries.

Each starter is designed to be deploy-ready. Follow the guide for your chosen hosting platform, such as Vercel or Cloudflare, to configure and deploy the generated app.

[Product specification](PRODUCT_SPEC.md) · [Agent guidelines](AGENTS.md) · [Apache License 2.0](LICENSE)
