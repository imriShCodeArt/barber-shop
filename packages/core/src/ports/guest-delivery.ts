/** Hands a guest appointment secret to an authorized channel. The core never stores the plaintext. */
export interface GuestCredentialDelivery {
  deliver(input: { appointmentId: string; secret: string }): Promise<void>;
}
