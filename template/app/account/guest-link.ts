const MANAGE_LINK =
  /\/manage\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})#([0-9a-f]{64})/i;

/** Reads an appointment id and guest token from a private manage link. */
export function parseGuestManageLink(
  value: string,
): { id: string; guestToken: string } | undefined {
  const match = value.trim().match(MANAGE_LINK);
  const id = match?.[1];
  const guestToken = match?.[2];
  if (!id || !guestToken) return undefined;
  return { id: id.toLowerCase(), guestToken: guestToken.toLowerCase() };
}
