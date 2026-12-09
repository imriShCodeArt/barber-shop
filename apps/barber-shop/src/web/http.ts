import { createHmac, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function cookie(req: IncomingMessage, name: string): string | undefined {
  return req.headers.cookie?.split(/;\s*/).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1);
}

export function setCookie(res: ServerResponse, name: string, value: string, secure: boolean, clear = false): void {
  res.appendHeader("Set-Cookie", `${name}=${value}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}${clear ? "; Max-Age=0" : ""}`);
}

export async function readForm(req: IncomingMessage, origin: string): Promise<URLSearchParams> {
  if (req.headers.origin !== origin) {
    throw new RequestError(403, "This form must be submitted from the booking site.");
  }
  if (req.headers["content-type"]?.split(";")[0] !== "application/x-www-form-urlencoded") {
    throw new RequestError(415, "Unsupported form submission.");
  }
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    length += chunk.length;
    if (length > 32_768) {
      throw new RequestError(413, "This form is too large.");
    }
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

export function field(form: URLSearchParams, name: string, maxLength = 256): string {
  const value = form.get(name)?.trim();
  if (!value || value.length > maxLength || form.getAll(name).length !== 1) {
    throw new RequestError(400, `Check the ${name} field.`);
  }
  return value;
}

export function optional(form: URLSearchParams, name: string): string | undefined {
  return form.get(name) ? field(form, name) : undefined;
}

export function password(form: URLSearchParams, name: string): string {
  const value = form.get(name);
  if (!value || value.length > 256 || form.getAll(name).length !== 1) {
    throw new RequestError(400, "Check the password field.");
  }
  return value;
}

export function instant(form: URLSearchParams, key: string): Date {
  const value = field(form, key);
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.toISOString() !== value) {
    throw new RequestError(400, "Choose an unambiguous date and time.");
  }
  return date;
}

export function tokenCodec<T>(key: Buffer) {
  function sign(body: string): Buffer {
    return createHmac("sha256", key).update(body).digest();
  }
  return {
    seal(data: T): string {
      const body = Buffer.from(JSON.stringify(data)).toString("base64url");
      return `${body}.${sign(body).toString("base64url")}`;
    },
    open(token: string): T {
      const [body, signature, extra] = token.split(".");
      if (!body || !signature || extra !== undefined) {
        throw new RequestError(400, "This confirmation is invalid. Start again.");
      }
      const mac = Buffer.from(signature, "base64url");
      const expected = sign(body);
      if (mac.length !== expected.length || !timingSafeEqual(mac, expected)) {
        throw new RequestError(400, "This confirmation is invalid. Start again.");
      }
      return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
    },
  };
}
