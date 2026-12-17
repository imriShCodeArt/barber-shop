# Rails by Clear Web

Rails generates a standalone backend for an appointment-based business. The generated app uses Clean Architecture so developers and AI coding agents can change booking rules independently of HTTP and storage code.

**Status — design stage.** This branch contains the project skeleton. The generator and the workflow below are planned.

## What the MVP generates

One command takes a project name and creates one backend in its own directory. The project includes the application source, a working booking example, tests and local setup instructions. It runs outside this repository. All booking logic lives in the generated project.

## Try the booking flow

The planned example uses one worker and a fixed appointment duration. Start the backend locally and request a 10:00 appointment through its API. The first request succeeds. A second request for the same time returns a conflict.

To change what counts as an overlap, edit the domain rule and run its tests. To replace in-memory storage, implement the application's repository interface. Neither change requires rewriting the HTTP handler.

## Scope

The MVP has one backend template. Frontend starters, UI components and separately distributed Rails packages are deferred. The example is for local development and loses its bookings on restart.

[Product specification](PRODUCT_SPEC.md) · [Agent guidelines](AGENTS.md) · [Apache License 2.0](LICENSE)
