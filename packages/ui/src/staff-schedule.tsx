import { useId, type ReactNode } from 'react';

import { StatusBadge, type StatusBadgeProps } from './foundation.js';
import type { ChoiceOption } from './pickers.js';

export type ScheduleEntry = {
  id: string;
  anchorId?: string;
  serviceName: string;
  customerName: string;
  staffName: string;
  timeLabel: string;
  termsLabel: string;
  statusLabel: string;
  statusTone?: StatusBadgeProps['tone'];
  phone?: string | null;
  email?: string | null;
  actions?: ReactNode;
};

export type StaffScheduleProps = {
  appointments: readonly ScheduleEntry[];
  toolbar?: ReactNode;
  summary?: ReactNode;
  emptyAction?: ReactNode;
  filters?: {
    action: string;
    date: string;
    staffMemberId: string;
    staff: readonly ChoiceOption[];
    error?: string;
  };
  messages?: {
    empty?: string;
    dayLabel?: string;
    staffLabel?: string;
    allStaff?: string;
    showSchedule?: string;
    appointmentTitle?: (service: string, customer: string) => string;
    appointmentTime?: (time: string, staff: string) => string;
    phone?: (phone: string) => string;
    email?: (email: string) => string;
  };
};

export function StaffSchedule({
  appointments,
  toolbar,
  summary,
  emptyAction,
  filters,
  messages,
}: StaffScheduleProps) {
  const id = useId();
  return (
    <div className="bui-schedule">
      {(toolbar || summary) && (
        <div className="bui-schedule-toolbar">
          {toolbar}
          {summary && <p className="bui-schedule-summary">{summary}</p>}
        </div>
      )}
      {filters && (
        <form
          action={filters.action}
          method="get"
          className="bui-schedule-filters"
        >
          <div className="bui-field">
            <label htmlFor={`${id}-day`}>{messages?.dayLabel ?? 'Day'}</label>
            <input
              className="bui-input"
              id={`${id}-day`}
              type="date"
              name="date"
              defaultValue={filters.date}
              key={filters.date}
              required
            />
          </div>
          <div className="bui-field">
            <label htmlFor={`${id}-staff`}>
              {messages?.staffLabel ?? 'Staff member'}
            </label>
            <select
              className="bui-input"
              id={`${id}-staff`}
              name="staff"
              defaultValue={filters.staffMemberId}
              key={filters.staffMemberId}
            >
              <option value="">{messages?.allStaff ?? 'All staff'}</option>
              {filters.staff.map((member) => (
                <option key={member.value} value={member.value}>
                  {member.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="bui-button bui-button-outline">
            {messages?.showSchedule ?? 'Show schedule'}
          </button>
        </form>
      )}
      {filters?.error && (
        <p role="alert" className="bui-error">
          {filters.error}
        </p>
      )}
      {appointments.length === 0 ? (
        <div className="bui-schedule-empty">
          <p className="bui-secondary">
            {messages?.empty ??
              'No appointments match this day and staff filter.'}
          </p>
          {emptyAction}
        </div>
      ) : (
        <ol role="list" className="bui-schedule-list">
          {appointments.map((entry) => (
            <li
              key={entry.id}
              id={entry.anchorId}
              tabIndex={entry.anchorId ? -1 : undefined}
              className="bui-schedule-entry"
            >
              <div className="bui-schedule-header">
                <div>
                  <h3>
                    {messages?.appointmentTitle?.(
                      entry.serviceName,
                      entry.customerName,
                    ) ?? `${entry.serviceName} · ${entry.customerName}`}
                  </h3>
                  <p className="bui-secondary">
                    {messages?.appointmentTime?.(
                      entry.timeLabel,
                      entry.staffName,
                    ) ?? `${entry.timeLabel} · ${entry.staffName}`}
                  </p>
                  <p className="bui-secondary">{entry.termsLabel}</p>
                </div>
                <StatusBadge tone={entry.statusTone}>
                  {entry.statusLabel}
                </StatusBadge>
              </div>
              {(entry.phone || entry.email) && (
                <p className="bui-schedule-contact">
                  {entry.phone && (
                    <span>
                      {messages?.phone?.(entry.phone) ??
                        `Phone: ${entry.phone}`}
                    </span>
                  )}
                  {entry.email && (
                    <span>
                      {messages?.email?.(entry.email) ??
                        `Email: ${entry.email}`}
                    </span>
                  )}
                </p>
              )}
              {entry.actions}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
