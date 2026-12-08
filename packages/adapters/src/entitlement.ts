import type { EntitlementVerification } from "@barber-shop/core";

/** Staff-assisted proof: the caller records that verification succeeded. */
export class ExplicitEntitlementVerification implements EntitlementVerification {
  async verify(input: { proofAccepted: boolean }): Promise<{ verified: boolean }> {
    return { verified: input.proofAccepted === true };
  }
}
