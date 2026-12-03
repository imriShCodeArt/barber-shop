import { createDeskService, type MessageStatus } from "@barbershop/core";
import { getShopRepositories } from "./repositories";

export function getDesk() {
  return createDeskService(getShopRepositories(), {
    delivery: {
      async send(draft): Promise<MessageStatus> {
        const url = process.env.EMAIL_WEBHOOK_URL;
        if (!url) return "LOGGED";
        try {
          const response = await fetch(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(draft),
          });
          return response.ok ? "SENT" : "FAILED";
        } catch {
          return "FAILED";
        }
      },
    },
    gateway: {
      async collect(input) {
        const url = process.env.PAYMENT_WEBHOOK_URL;
        if (!url) return { ok: true, reference: `simulated:${input.appointmentId}` };
        try {
          const response = await fetch(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              amountCents: input.amountCents,
              appointmentId: input.appointmentId,
            }),
          });
          return { ok: response.ok, reference: "webhook" };
        } catch {
          return { ok: false, reference: "webhook" };
        }
      },
    },
  });
}
