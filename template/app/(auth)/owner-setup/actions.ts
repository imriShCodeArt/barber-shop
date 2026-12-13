'use server';

import { redirect, RedirectType } from 'next/navigation';

import { getInjection } from '@/di/container';

export async function setOwnerPassword(formData: FormData): Promise<string> {
  try {
    const controller = getInjection('ISetOwnerPasswordController');
    const error = await controller({
      token: formData.get('token'),
      password: formData.get('password'),
      confirmPassword: formData.get('confirm-password'),
    });
    if (error) return error;
  } catch {
    // Do not report the exception or request data from this credential path.
    getInjection('ICrashReporterService').report(
      new Error('Owner password setup failed.'),
    );
    return 'Could not set the password. Please try again.';
  }

  redirect('/sign-in', RedirectType.replace);
}
