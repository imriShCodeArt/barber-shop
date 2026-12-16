# Components

Reusable layout, controls and booking views belong here. A component receives display-ready data, messages and actions. It knows no Next.js routes, sessions or scheduling rules. Visible text comes from a messages object, with English defaults. `index.ts` is the public entry. `styles.css` is the stylesheet the package build reads, and components take their colours, fonts and spacing from the app theme.

Keep `index.ts` and `styles.css`. Replace `placeholder.tsx` with the first component, then delete the placeholder. Browser checks for these components live in the template.

This package imports React and Radix UI only. It does not import `@clearweb/rails` or `@clearweb/rails-postgres`, and it does not contain booking rules.

Where a change belongs is in [Contributing](../../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../../ARCHITECTURE.md#dependency-rules).
