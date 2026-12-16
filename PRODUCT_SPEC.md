# Rails by Clear Web · Product specification

Status: First draft  
Scope: v1

## Goal

Rails generates extensible web applications whose Clean Architecture boundaries are enforced by automated checks. V1 must prove that a developer or AI coding agent can extend a generated app through its existing use cases and that the app rejects code that crosses a forbidden layer boundary.

Appointment booking is the first domain used to demonstrate that workflow. The initial audience is developers and agencies building or customizing appointment-based apps.

## Create an app

The developer runs `npx @clearweb/create-rails`, or `rails new` if the CLI is installed. Interactive prompts and command-line flags use the same options.

1. **Starter.** Choose a backend-only project or a full-stack Next.js project. Both use the same backend foundation and architecture rules. A backend-only project can serve a custom frontend, and the Next.js starter includes the Rails UI packages.
2. **Features.** Select from booking, service management, multiple workers, and walk-ins. The CLI validates dependencies between selections before generating files.
3. **Layout.** Full-stack projects offer solo and team layouts. The layout controls presentation. The multiple-workers feature controls whether the app supports more than one worker.
4. **Languages.** Choose one default language and any additional available languages.
5. **Generation.** The CLI creates the project, saves the selections in `rails.config.json`, installs dependencies, and gets the app running locally through a short setup flow.

## Booking capabilities

V1 includes enough working behavior to exercise the generated architecture end to end.

| Capability | V1 behavior |
| --- | --- |
| Service management | Staff can create and edit services. Customers can select from the configured services when booking. |
| Booking | A customer can choose an available slot and make an appointment. |
| Multiple workers | A business can configure more than one worker and take bookings against each worker’s availability. |
| Walk-ins | Staff can record an appointment for a customer who arrives without a booking. |
| Multilingual support | A full-stack app can display its starter interface in the configured languages and uses the chosen default on first visit. |

## Release acceptance

- Generate and run both starters locally. Use prompts for one and flags for the other. Confirm their saved configuration matches the choices and the selected features work through the backend interface or the full-stack UI.
- Generate a solo configuration and a team configuration. Exercise multiple-worker booking and walk-in entry. Switch between two configured languages in a full-stack app.
- From each generated project, run the included architecture check against a conforming change and a change that imports infrastructure directly into the application layer. The conforming change passes, and the forbidden import fails with an explanation of the boundary. The check runs during CI, and the generated project includes agent instructions that explain where to put new logic and how to run it.

## Future scope and open decisions

Server deployment automation is a future capability for supported environments. V1 ends with a working local app. A complete booking product for a live business is beyond the v1 proof of concept.

The supported launch languages and exact feature dependency rules are open.
