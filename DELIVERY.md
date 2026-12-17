# Run the backend template locally

**Planned sprint workflow.** The current skeleton cannot generate an app yet.

1. Generate a standalone backend named `my-app` in a new directory. The generator must leave existing directories untouched.
2. From the generated app’s parent directory, run these commands with Node.js 24 and npm.

   ```sh
   cd my-app
   npm install
   npm test
   npm run dev
   ```

3. Send the generated README’s sample booking request twice. Expect **201 Created** for the first request and **409 Conflict** for the second. Restarting the server clears the in-memory schedule.

## Clean Architecture in `src/`

- `domain/` defines appointment and overlap rules.
- `application/` coordinates booking and defines the repository interface.
- `adapters/http/` translates HTTP requests and responses.
- `infrastructure/` implements in-memory storage.
- `main.ts` connects the adapters to the use case.

Keep HTTP and storage imports out of the domain and application layers.

## Deployment and upgrades

The [MVP](PRODUCT_SPEC.md) targets local development only. Server deployment and automated upgrades are unsupported. To adopt later template changes, compare a fresh copy with your app, apply changes manually and rerun the tests.
