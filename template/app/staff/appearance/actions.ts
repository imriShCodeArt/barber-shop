'use server';

import { AccessDeniedError, InputParseError } from '@clearweb/rails';
import { redirect } from 'next/navigation';

import { getInjection } from '@/di/container';
import { UnauthenticatedError } from '@/src/entities/errors/auth';

import { staffSessionToken } from '../staff-session';

export async function selectPresentation(formData: FormData): Promise<void> {
  try {
    await getInjection('IPresentationController').select(
      await staffSessionToken(),
      formData.get('template'),
    );
  } catch (error) {
    if (error instanceof UnauthenticatedError) redirect('/sign-in');
    if (error instanceof AccessDeniedError) redirect('/staff');
    if (error instanceof InputParseError) {
      redirect('/staff/appearance?error=choice');
    }
    throw error;
  }
  redirect('/');
}
