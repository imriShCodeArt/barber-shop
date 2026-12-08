import type { GuestCredentialDelivery } from "@barber-shop/core";

/** Local default: delivery is the app's responsibility; the core still emits the secret once. */
export class NoopGuestDelivery implements GuestCredentialDelivery {
  async deliver(_input: { appointmentId: string; secret: string }): Promise<void> {
    return;
  }
}
