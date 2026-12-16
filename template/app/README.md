# Pages

Pages, server actions and the theme belong here. `layout.tsx` and `page.tsx` are the App Router entry. `globals.css` holds the theme variables. The default locale is Hebrew, right to left, and English stays available. A page asks `di` for a controller with `getInjection`.

Add a route folder when a page needs one. Replace `placeholder.tsx` with the first page or shared component, then delete the placeholder.

Each layer uses only layers further in. `app` reaches a controller through `di` and does not call use cases, repositories or services. Only `di` and `scripts` import `@clearweb/rails-postgres`.

Where a change belongs is in [Contributing](../../CONTRIBUTING.md#where-a-change-belongs). The dependency rules are in [Architecture](../../ARCHITECTURE.md#dependency-rules).
