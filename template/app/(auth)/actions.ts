'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { getMessages } from '@/app/_lib/i18n';
import { getLocale } from '@/app/_lib/locale';
import { SESSION_COOKIE } from '@/config';
import { getInjection } from '@/di/container';
import {
  AuthenticationError,
  EmailTakenError,
  SignInLimitError,
} from '@/src/entities/errors/auth';
import { InputParseError } from '@/src/entities/errors/common';
import type { Cookie } from '@/src/entities/models/cookie';

/** What a form shows after a failed attempt. The email is kept so that it need not be typed again. */
export type FormState = { error: string; email: string } | undefined;

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

export async function signIn(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = text(formData.get('email'));
  const locale = await getLocale();
  const errors = getMessages(locale).errors;
  let cookie: Cookie;
  try {
    const signInController = getInjection('ISignInController');
    cookie = await signInController({
      email,
      password: formData.get('password'),
    });
  } catch (error) {
    if (error instanceof SignInLimitError) {
      return { error: error.message, email };
    }
    if (
      error instanceof InputParseError ||
      error instanceof AuthenticationError
    ) {
      return { error: errors.incorrectCredentials, email };
    }
    getInjection('ICrashReporterService').report(error);
    return { error: errors.unexpected, email };
  }

  (await cookies()).set(cookie.name, cookie.value, cookie.attributes);
  if (
    await getInjection('IPresentationController').shouldPromptOwner(
      cookie.value,
    )
  ) {
    redirect('/staff/appearance');
  }
  redirect('/account');
}

export async function signUp(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const email = text(formData.get('email'));
  const locale = await getLocale();
  const errors = getMessages(locale).errors;
  let cookie: Cookie;
  try {
    const signUpController = getInjection('ISignUpController');
    cookie = await signUpController({
      email,
      password: formData.get('password'),
      confirmPassword: formData.get('confirm-password'),
    });
  } catch (error) {
    if (error instanceof InputParseError) {
      return { error: `${error.message}.`, email };
    }
    if (error instanceof EmailTakenError) {
      return { error: errors.emailTaken, email };
    }
    getInjection('ICrashReporterService').report(error);
    return { error: errors.unexpected, email };
  }

  (await cookies()).set(cookie.name, cookie.value, cookie.attributes);
  redirect('/account');
}

export async function signOut(): Promise<void> {
  const cookieStore = await cookies();
  const signOutController = getInjection('ISignOutController');
  const blankCookie = await signOutController(
    cookieStore.get(SESSION_COOKIE)?.value,
  );

  cookieStore.set(blankCookie.name, blankCookie.value, blankCookie.attributes);
  redirect('/sign-in');
}
