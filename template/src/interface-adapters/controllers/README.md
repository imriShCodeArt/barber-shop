# Controllers

A controller reads the session, parses the request, calls a use case and shapes the result for the page. It does not decide whether a booking is allowed. Hiding a control is not an access check.

Follow the reference file names, such as `book-appointment.controller.ts`. Group controllers by area in a subfolder when more than one belongs together. Replace `placeholder.ts` with the first controller, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../../ARCHITECTURE.md#dependency-rules).
