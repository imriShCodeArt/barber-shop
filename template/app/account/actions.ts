'use server';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { claimAppointment } from '@/app/manage/[id]/actions';

import { parseGuestManageLink } from './guest-link';

export type ClaimFormState = { ok: true } | { ok: false; error: string };

export async function claimGuestVisit(
  _previous: ClaimFormState | undefined,
  formData: FormData,
): Promise<ClaimFormState> {
  const copy = getMessages(await getLocale()).account.claim;
  const parsed = parseGuestManageLink(String(formData.get('link') ?? ''));
  if (!parsed) {
    return { ok: false, error: copy.invalid };
  }
  const result = await claimAppointment(parsed);
  if (!result.ok) {
    return { ok: false, error: result.error };
  }
  return { ok: true };
}
