# Rails by Clear Web · Product specification

**Working draft for v1.** The founder approved the product identity on 16 December 2026. The remaining requirements are under review.

## Vision

Rails is a shared development methodology for human developers and AI coding agents building and maintaining web applications. It gives both the same rules for deciding where a change belongs, which existing code to reuse and how to verify the result.

The CLI creates a project from a starter template. Clean Architecture conventions define where business rules live and which dependencies are allowed. Reusable npm packages provide common capabilities. Local and CI checks enforce the dependency rules, and behavioral tests verify that different interfaces apply the same business policies.

### Audience and first use case

Rails is for developers and agencies building custom web applications, whether they work independently or with coding agents. The first end-to-end example is an appointment application. The architecture rules and checks must also work in a project with no booking code.

For example, a developer replaces the booking page and an agent adds a time picker to another page. Both use the same backend availability check. When the business changes its booking cutoff, one policy change applies to both pages and direct API requests.

## V1 objective

Prove that Rails can generate a deploy-ready app that runs locally, support a meaningful customization, and catch architectural violations introduced during development. Booking provides the first end-to-end demonstration. Production readiness for a live business is a later milestone.

## From installation to customization

1. **Start the wizard.** Install the Rails CLI and run `rails new`, or use `npx @clearweb/create-rails` for a one-time invocation. Flags accept the same choices as the prompts.
2. **Choose a starting point.** All options share the same extensible backend and architecture checks.
3. **Select features.** Choose booking, service management, multiple workers, and walk-ins as needed. The CLI explains dependencies and resolves conflicts with the developer before writing files.
4. **Configure the interface.** Choose a solo or team layout for the complete starter. Select a default language and optional additional languages. Layout controls presentation. Multiple-worker support controls scheduling.
5. **Run locally.** The CLI saves the selections in `rails.config.json`, generates the project, installs dependencies, and guides the developer through any remaining setup until the app runs locally.
6. **Make it yours.** Enter business details, replace images and copy, and customize the theme. Edit sections, compose new ones from small components, or add pages. Extend the frontend, backend, or both as requirements change.

### Starting points

| Choice | What the developer receives |
| --- | --- |
| Backend only | A working backend with the selected features and a documented interface for a new or existing frontend. |
| Minimal Next.js | The backend plus a minimal Next.js app with the Rails UI package and connection settings in place. The developer composes the pages. |
| Complete Next.js | A working app with pages and sections for the selected features, a layout, and connected UI components. |

Developers can also install the UI package manually. It provides small controls, menus, drawers, and larger scheduling components. Hooks use environment configuration to connect interactive components to the backend. The backend validates business rules for every client.

## Extending the application

Rails provides an npm package of typed helpers and a documented pattern for each layer. A developer can add a feature or replace a supported behavior by implementing the relevant contracts in the app. The guides must show how to create, connect, and test each part, from a domain model to a UI component.

| Layer | What the developer can add or customize |
| --- | --- |
| Domain | Models, business rules, policies, and errors |
| Application | Use cases and interfaces for repositories and services |
| Infrastructure | Storage implementations and external service adapters |
| Interface adapters | Controllers that translate requests and use case results |
| Frontend | Hooks, components, sections, pages, and themes |

For example, a business might require 30 minutes of advance notice for online bookings. The developer implements a booking policy, registers it with the use case, and tests the cutoff. Both the starter UI and a custom client receive the same decision. The UI can customize how it explains the rejection.

## Architecture enforcement

Generated projects include guidance for people and coding agents, examples of allowed dependencies, and commands for checking a change locally. The same checks run in CI before delivery.

- ESLint enforces layer boundaries. For example, an application use case may depend on a repository interface. Importing its PostgreSQL implementation directly must fail.
- TypeScript checks that custom implementations satisfy the contracts defined by Rails helpers.
- Architecture tests verify dependency rules. Behavioral tests verify that different entry points respect the same business rules, including custom policies.
- A failed check identifies the violation and explains how to correct it. Agent instructions point to the relevant guide and existing implementation.

**Proposed tooling.** Expose the checks through `rails check` and ship an `AGENTS.md` file. Keep enforcement independent of the editor or AI provider. Tool-specific skills can supplement the shared instructions later.

## V1 booking behavior

| Feature | Minimum working behavior |
| --- | --- |
| Service management | Staff create and edit services. Customers choose from the available services when booking. |
| Booking | Customers select an available time and book an appointment. |
| Multiple workers | Businesses configure workers. Each worker has independent availability. |
| Walk-ins | Staff record an appointment for a customer who arrives without a reservation. |
| Languages | The starter UI opens in the default language and lets users switch to another configured language. |

**Proposed defaults.** Support English and Hebrew in v1 to exercise both text directions. Booking requires a service catalog, which can be preconfigured or managed by staff. Walk-ins require booking. Multiple workers can be enabled independently of the visual layout.

## Ownership and maintenance

**Proposed product decisions**

- **Application ownership.** Developers control the generated source, configuration, and customizations. Rails maintains the reusable npm packages and documents their public contracts.
- **Upgrades.** Developers can update compatible packages independently without regenerating the app. Breaking changes require migration instructions.
- **Feature lifecycle.** V1 supports feature selection during creation and documented extensions afterward. Later, `rails add` and `rails remove` should preview dependencies and affected files, preserve custom work, and keep stored business data by default.
- **Ecosystem.** Publish the extension contracts so third parties can eventually distribute compatible features, templates, UI packages, and adapters.

## V1 acceptance tests

1. Generate all three starting points and run each locally. Generate the same configuration with prompts and flags and verify equivalent settings and enabled features. An invalid combination must be reported before files are written.
2. Create a service, book a slot, and record a walk-in. Verify that booking one worker leaves another worker available at the same time. Exercise both solo and team layouts and switch between two languages.
3. Build a new section in the minimal starter using a Rails scheduling component. Confirm it retrieves availability and submits a booking through the existing backend.
4. Add a custom booking policy using the documented helpers. Verify that the UI and a direct backend request enforce the same cutoff and that the architecture checks pass.
5. Introduce a direct infrastructure import into an application use case in each starter. Verify that local checks and CI fail, explain the boundary, and pass again when the dependency goes through the interface.
6. Follow the deployment guide for each documented starter and platform combination using a fresh project. Verify that the deployed backend responds and that any included UI can reach it and complete a configured feature flow.

## Deployment

V1 starters must be deploy-ready after the developer supplies the documented environment settings and provisions any required services. Rails provides deployment guides for supported hosting platforms, with Vercel and Cloudflare as initial targets. Each guide identifies compatible starters, runtime requirements, build settings, environment variables, database setup, and steps to verify the deployed app.

Developers choose their host and run the deployment. A future CLI release may automate deployment for selected environments.
