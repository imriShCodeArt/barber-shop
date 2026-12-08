/**
 * Entitlement proof for guest recovery and customer linking.
 * Contact match or a single appointment token is not enough.
 */
export interface EntitlementVerification {
  verify(input: { proofAccepted: boolean }): Promise<{ verified: boolean }>;
}
