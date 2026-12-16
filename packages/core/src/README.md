# Public entry

`index.ts` is the public entry of `@clearweb/rails`. Export the models, errors, interfaces and use cases from here once the layer folders contain them.

Keep `index.ts`. Replace `placeholder.ts` with the first module that belongs in this folder rather than in a layer folder, then delete the placeholder.

This package imports no framework, database library, React, or other package from this repository. Booking rules stay here, not in the template or the UI package.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
