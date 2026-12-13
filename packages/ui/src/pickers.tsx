'use client';

import { Label } from '@radix-ui/react-label';
import { useId, type ReactNode } from 'react';

export type ChoiceOption = { value: string; label: string };
export type ServiceOption = ChoiceOption & { details?: string };

type SelectionProps = {
  name?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
};

function Choices({
  options,
  name,
  value,
  onChange,
  layout,
}: SelectionProps & {
  options: readonly ServiceOption[];
  layout: 'services' | 'staff' | 'times';
}) {
  const id = useId();
  return (
    <div className={`bui-choices bui-choices-${layout}`}>
      {options.map((option) => (
        <label key={option.value} className="bui-choice">
          <input
            type="radio"
            className="bui-sr-only"
            name={name ?? id}
            value={option.value}
            checked={value === option.value}
            onChange={(event) => onChange(event.currentTarget.value)}
          />
          <span>{option.label}</span>
          {option.details && (
            <span className="bui-choice-details">{option.details}</span>
          )}
        </label>
      ))}
    </div>
  );
}

function Group({
  legend,
  disabled,
  children,
}: {
  legend: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className="bui-group" disabled={disabled}>
      <legend>{legend}</legend>
      {children}
    </fieldset>
  );
}

export type ServicePickerProps = SelectionProps & {
  options: readonly ServiceOption[];
  messages?: { legend?: string };
};

export function ServicePicker({
  messages,
  disabled,
  ...selection
}: ServicePickerProps) {
  return (
    <Group legend={messages?.legend ?? '1. Service'} disabled={disabled}>
      <Choices {...selection} layout="services" />
    </Group>
  );
}

export type StaffPickerProps = SelectionProps & {
  options: readonly ChoiceOption[];
  messages?: { legend?: string };
};

export function StaffPicker({
  messages,
  disabled,
  ...selection
}: StaffPickerProps) {
  return (
    <Group legend={messages?.legend ?? '2. Staff member'} disabled={disabled}>
      <Choices {...selection} layout="staff" />
    </Group>
  );
}

export type DatePickerProps = {
  name?: string;
  value: string;
  onChange: (date: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  timeZone?: string;
  messages?: {
    legend?: string;
    label?: string;
    timeZoneNote?: (timeZone: string) => string;
  };
};

export function DatePicker({
  name,
  value,
  onChange,
  min,
  max,
  disabled,
  timeZone,
  messages,
}: DatePickerProps) {
  const id = useId();
  const note = `${id}-note`;
  return (
    <Group legend={messages?.legend ?? '3. Day'} disabled={disabled}>
      <Label className="bui-sr-only" htmlFor={id}>
        {messages?.label ?? 'Day'}
      </Label>
      <input
        className="bui-input bui-input-date"
        id={id}
        name={name}
        type="date"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        aria-describedby={timeZone ? note : undefined}
      />
      {timeZone && (
        <p id={note} className="bui-note">
          {messages?.timeZoneNote?.(timeZone) ??
            `Days and times are in the business's time zone (${timeZone}).`}
        </p>
      )}
    </Group>
  );
}

export type TimeSlotState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; options: readonly ChoiceOption[] };

export type TimeSlotPickerProps = SelectionProps & {
  state: TimeSlotState;
  messages?: {
    legend?: string;
    loading?: string;
    empty?: string;
    available?: (count: number) => string;
  };
};

export function TimeSlotPicker({
  state,
  messages,
  disabled,
  ...selection
}: TimeSlotPickerProps) {
  const options = state.status === 'ready' ? state.options : [];
  const idle = state.status === 'idle';
  const showNote = !idle && options.length === 0;
  const note =
    state.status === 'error'
      ? state.message
      : state.status === 'loading'
        ? (messages?.loading ?? 'Loading the free times…')
        : idle
          ? ''
          : options.length === 0
            ? (messages?.empty ??
              'No times are free on this day. Try another day.')
            : (messages?.available?.(options.length) ??
              (options.length === 1
                ? '1 time available.'
                : `${options.length} times available.`));

  return (
    <fieldset
      className={idle ? 'bui-group bui-idle' : 'bui-group'}
      disabled={disabled}
    >
      {!idle && <legend>{messages?.legend ?? '4. Time'}</legend>}
      {/* Keep the live region mounted before and during the availability request. */}
      <p
        role="status"
        className={
          showNote
            ? state.status === 'error'
              ? 'bui-error'
              : 'bui-secondary'
            : 'bui-sr-only'
        }
      >
        {note}
      </p>
      {options.length > 0 && (
        <Choices {...selection} options={options} layout="times" />
      )}
    </fieldset>
  );
}
