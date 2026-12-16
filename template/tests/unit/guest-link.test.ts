import { describe, expect, it } from 'vitest';

import { parseGuestManageLink } from '@/app/account/guest-link';

const ID = 'edb58eac-5925-4def-bc71-ac3905f0803a';
const TOKEN = 'ab'.repeat(32);

describe('parseGuestManageLink', () => {
  it.each([
    `/manage/${ID}#${TOKEN}`,
    `https://example.test/manage/${ID}#${TOKEN}`,
    `  http://localhost:3000/manage/${ID.toUpperCase()}#${TOKEN.toUpperCase()}  `,
  ])('reads the appointment and secret from %s', (link) => {
    expect(parseGuestManageLink(link)).toEqual({
      id: ID,
      guestToken: TOKEN,
    });
  });

  it.each([
    '',
    `/manage/${ID}`,
    `/manage/${ID}#not-a-secret`,
    `https://example.test/account#${TOKEN}`,
    TOKEN,
  ])('rejects %s', (link) => {
    expect(parseGuestManageLink(link)).toBeUndefined();
  });
});
