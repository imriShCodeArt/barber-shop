# Run the backend template locally

**Planned sprint workflow.** The generation command and generated app scripts below describe the intended interface for this sprint. They are unavailable for this MVP in the current skeleton.

## Create and install

With Node.js 24 and npm installed, run the following from the Rails repository root. The generator creates `my-app` next to the repository and stops if that directory already exists.

```sh
npm run generate -- ../my-app
cd ../my-app
npm install
npm test
npm run dev
```

Send the generated README’s sample booking request twice. The first request should return **201 Created** and the second **409 Conflict**. The in-memory schedule clears on restart.

## Clean Architecture in `src/`

- `domain/` defines appointment and overlap rules.
- `application/` coordinates booking and defines the repository interface.
- `adapters/http/` translates HTTP requests and responses.
- `infrastructure/` implements in-memory storage.
- `main.ts` connects the adapters to the use case.

Keep HTTP and storage imports out of the domain and application layers.

## Deployment and upgrades

The [MVP](PRODUCT_SPEC.md) targets local development only. Server deployment and automated upgrades are unsupported. To adopt later template changes, compare a fresh copy with your app, apply changes manually and rerun the tests.
