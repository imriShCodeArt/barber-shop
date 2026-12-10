# `@barber-shop/adapters`

The default server-side implementations use PostgreSQL and a local identity realm. See the [barber shop composition root](../../apps/barber-shop/src/index.ts) for the complete wiring. Apps use the public package exports and supply implementations for `CorePorts` when they call `createApplicationBoundary`.

## Replace a port

When composing a test or a deployment, keep the same port contract and replace only the chosen implementation. For example, with the other `CorePorts` already configured:

```ts
import { createApplicationBoundary, type CorePorts, type EntitlementVerification } from "@barber-shop/core";

export function withVerification(ports: CorePorts, entitlement: EntitlementVerification) {
  return createApplicationBoundary({ ...ports, entitlement });
}
```

The verifier supplies proof, not authorization. Core still checks the actor and business before invoking it for protected operations. The default verifier accepts a trusted server-side attestation after independent proof; a form value or a customer contact match alone is not proof.

Keep the PostgreSQL store and unit of work paired on the same pool. The current credential-delivery port is invoked inside the transaction. A thrown delivery error rolls back the database changes; rollback cannot undo a message already sent by an external provider. The default reference app uses `NoopGuestDelivery` and handles the credential itself. An external provider that needs durable, retry-safe delivery must account for this limitation.

The PostgreSQL end-to-end suite substitutes verification and delivery through the public ports and checks that denied recovery never delivers a credential and that failed delivery leaves the prior grant valid. Run `npm run test:e2e` using the test database setup in [CONTRIBUTING.md](../../CONTRIBUTING.md).
