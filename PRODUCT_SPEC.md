# Rails by Clear Web · Product specification

**MVP scope · 17 December 2026**

## Product

Rails generates one standalone backend application for an appointment-based business. The generated source demonstrates Clean Architecture through a working booking flow. Developers and AI coding agents can extend that source directly.

The MVP excludes UI and separately distributed Rails packages. The workflow and booking example below are proposed acceptance criteria for this narrower scope.

## Generation

1. The developer supplies a project name to a single generation command. There is one template and no feature wizard.
2. The generator writes a self-contained project into a new directory. If the destination already exists, it stops without modifying it.
3. The developer follows the generated README to install dependencies, run tests, start the backend locally and send an example request.

The project contains its own domain rules, use case, HTTP adapter, storage adapter and tests. It must run without the Rails repository, a linked workspace, a separately installed Rails library or a hosted service.

## Smallest working example

Use one worker, one fixed service duration of 30 minutes and in-memory storage. A booking request supplies a start time with a UTC offset. The backend calculates the end time and returns the created appointment with an identifier. Reject missing or invalid times and overlapping appointments. Adjacent appointments are allowed. Restarting the process clears the schedule.

## Clean Architecture

| Responsibility | Where it belongs |
| --- | --- |
| Determine the appointment interval and whether two intervals overlap | Domain |
| Coordinate booking and define the repository interface | Application |
| Translate HTTP input and map outcomes to responses | HTTP adapter |
| Store appointments and implement the repository interface | Infrastructure |
| Connect the concrete adapters to the use case | Application entry point |

The domain has no dependencies on other layers. The application depends on the domain and owns the interfaces it needs. Neither layer imports HTTP or storage implementations. The booking use case must be testable without starting a server.

## MVP acceptance tests

- Generate a fresh project outside the Rails repository. Follow only its README to run the tests and start the API. Repeat generation at the same path and verify the existing files are unchanged.
- On an empty schedule, book 10:00 UTC. Expect HTTP 201 and an appointment ending at 10:30. On the same date, 10:00 and 10:15 return 409. A 10:30 booking succeeds. An invalid time returns 400 and creates no appointment.
- Run the booking tests with a test repository and no HTTP server. Verify the dependency boundaries above and confirm that the HTTP handler delegates booking decisions to the use case.

## Deferred

Frontend starters, UI components, shared Rails packages, selectable modules, multiple workers, service administration, authentication, persistent storage and deployment automation are outside the MVP. The generated example is intended for local development. It makes no production-readiness guarantee.
