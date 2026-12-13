'use client';

import { Label } from '@radix-ui/react-label';
import { useId, type ComponentProps, type ReactNode } from 'react';

import { ProgressSteps, type ProgressStepsProps } from './foundation.js';

export type BookingFormProps = {
  /** Place the pickers here, in the order they should be used. */
  children: ReactNode;
  progress?: ProgressStepsProps;
  contact?: {
    defaultEmail?: string;
    savedToAccount?: boolean;
    nameMaxLength?: number;
    emailMaxLength?: number;
    phoneMinLength?: number;
    phoneMaxLength?: number;
  };
  /** When provided, shows the summary and the submit button. */
  summary?: ReactNode;
  onSubmit: NonNullable<ComponentProps<'form'>['onSubmit']>;
  pending?: boolean;
  error?: string;
  messages?: {
    contactLegend?: string;
    nameLabel?: string;
    emailLabel?: string;
    phoneLabel?: string;
    contactNote?: string;
    accountNote?: string;
    submit?: string;
    submitting?: string;
  };
};

export function BookingForm({
  children,
  progress,
  contact,
  summary,
  onSubmit,
  pending,
  error,
  messages,
}: BookingFormProps) {
  const id = useId();
  const note = `${id}-contact`;
  return (
    <form className="bui-booking-form" onSubmit={onSubmit}>
      {progress && <ProgressSteps {...progress} />}
      {children}
      {contact && (
        <fieldset className="bui-group" disabled={pending}>
          <legend>{messages?.contactLegend ?? '5. Your details'}</legend>
          <div className="bui-field">
            <Label htmlFor={`${id}-name`}>
              {messages?.nameLabel ?? 'Name'}
            </Label>
            <input
              className="bui-input"
              id={`${id}-name`}
              name="name"
              autoComplete="name"
              required
              maxLength={contact.nameMaxLength}
            />
          </div>
          <div className="bui-field">
            <Label htmlFor={`${id}-email`}>
              {messages?.emailLabel ?? 'Email'}
            </Label>
            <input
              className="bui-input"
              id={`${id}-email`}
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={contact.defaultEmail}
              maxLength={contact.emailMaxLength}
              aria-describedby={note}
            />
          </div>
          <div className="bui-field">
            <Label htmlFor={`${id}-phone`}>
              {messages?.phoneLabel ?? 'Phone'}
            </Label>
            <input
              className="bui-input"
              id={`${id}-phone`}
              name="phone"
              type="tel"
              autoComplete="tel"
              minLength={contact.phoneMinLength}
              maxLength={contact.phoneMaxLength}
              aria-describedby={note}
            />
          </div>
          <p id={note} className="bui-note">
            {messages?.contactNote ??
              'Give an email address, a phone number, or both.'}
          </p>
          {contact.savedToAccount && (
            <p className="bui-note">
              {messages?.accountNote ??
                'This appointment will be saved to your account.'}
            </p>
          )}
        </fieldset>
      )}
      <p role="alert" className={error ? 'bui-error' : 'bui-sr-only'}>
        {error}
      </p>
      {summary !== undefined && (
        <div className="bui-summary">
          <div className="bui-summary-content">{summary}</div>
          <button
            type="submit"
            className="bui-button"
            disabled={pending}
            aria-busy={pending}
          >
            {pending
              ? (messages?.submitting ?? 'Booking…')
              : (messages?.submit ?? 'Book appointment')}
          </button>
        </div>
      )}
    </form>
  );
}
