function encode(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0;
    const second = bytes[index + 1] ?? 0;
    const third = bytes[index + 2] ?? 0;
    const triple = (first << 16) | (second << 8) | third;
    out += alphabet[(triple >> 18) & 63];
    out += alphabet[(triple >> 12) & 63];
    if (index + 1 < bytes.length) out += alphabet[(triple >> 6) & 63];
    if (index + 2 < bytes.length) out += alphabet[triple & 63];
  }
  return out;
}

export function createToken(): string {
  const bytes = new Uint8Array(18);
  const webCrypto = (globalThis as { crypto?: { getRandomValues: (array: Uint8Array) => Uint8Array } }).crypto;
  if (webCrypto) {
    webCrypto.getRandomValues(bytes);
    return encode(bytes);
  }

  return Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
}

export function createId(prefix: string): string {
  return `${prefix}_${createToken()}`;
}
