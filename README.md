# Rails by Clear Web

Rails gives AI-assisted web development what tracks give trains: a defined path to follow. It’s a Clean Architecture framework and a suite of project templates and npm packages for building web apps on a deployment-ready foundation. Rails is designed to enforce architecture rules so AI coding agents respect layer boundaries and reuse existing business logic, helping keep apps stable and secure as they evolve.

## Create an app

The planned first-time command is `npx @clearweb/create-rails`. If the CLI is already installed, run `rails new`.

1. **Pick a starter.** Choose an extensible backend for a custom frontend, or a full-stack Next.js app with the Rails UI packages preinstalled.
2. **Select features.** Pick what you need, such as booking, multiple workers, walk-ins, or service management. The CLI checks feature dependencies.
3. **Choose a layout.** Full-stack apps can start with a solo or team layout.
4. **Choose languages.** Set the default language and add any others the app should support.
5. **Generate the app.** The CLI creates the project, installs dependencies, and records your selections in `rails.config.json`. You can run the app locally or deploy it to your own server.

You can use flags to supply the same options without prompts. You can also install the Rails UI packages manually in a custom frontend. Components for menus, drawers, and scheduling can connect to the backend through hooks and environment configuration.

This branch contains the project skeleton. The CLI, templates, and architecture enforcement described above are the intended product direction.

[Agent guidelines](AGENTS.md) · [Apache License 2.0](LICENSE)
