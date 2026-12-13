import { useId, type ReactNode } from 'react';

export type AppShellProps = {
  brand: ReactNode;
  navigation?: ReactNode;
  utilities?: ReactNode;
  children: ReactNode;
  variant?: 'customer' | 'staff';
  navigationLabel?: string;
  skipLinkLabel?: string;
  mainId?: string;
};

/**
 * The responsive application frame. The app supplies links so this component
 * stays independent of its router and access rules.
 */
export function AppShell({
  brand,
  navigation,
  utilities,
  children,
  variant = 'customer',
  navigationLabel = 'Primary navigation',
  skipLinkLabel = 'Skip to main content',
  mainId = 'main-content',
}: AppShellProps) {
  return (
    <div className={`bui-app-shell bui-app-shell-${variant}`}>
      <a className="bui-skip-link" href={`#${mainId}`}>
        {skipLinkLabel}
      </a>
      <header className="bui-app-header">
        <div className="bui-app-header-inner">
          <div className="bui-app-brand">{brand}</div>
          {navigation && (
            <nav className="bui-app-navigation" aria-label={navigationLabel}>
              {navigation}
            </nav>
          )}
          {utilities && <div className="bui-app-utilities">{utilities}</div>}
        </div>
      </header>
      <main id={mainId} className="bui-app-main">
        {children}
      </main>
    </div>
  );
}

export type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
};

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
}: PageHeaderProps) {
  return (
    <header className="bui-page-header">
      <div className="bui-page-heading">
        {eyebrow && <p className="bui-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="bui-page-description">{description}</p>}
      </div>
      {actions && <div className="bui-page-actions">{actions}</div>}
    </header>
  );
}

export type PanelProps = {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  tone?: 'default' | 'muted' | 'accent';
};

export function Panel({
  title,
  description,
  actions,
  children,
  tone = 'default',
}: PanelProps) {
  const id = useId();
  return (
    <section
      className={`bui-panel bui-panel-${tone}`}
      aria-labelledby={title ? id : undefined}
    >
      {(title || description || actions) && (
        <div className="bui-panel-header">
          <div className="bui-panel-heading">
            {title && <h2 id={id}>{title}</h2>}
            {description && (
              <p className="bui-panel-description">{description}</p>
            )}
          </div>
          {actions && <div className="bui-panel-actions">{actions}</div>}
        </div>
      )}
      <div className="bui-panel-content">{children}</div>
    </section>
  );
}

export type NoticeProps = {
  title?: ReactNode;
  children: ReactNode;
  tone?: 'info' | 'success' | 'warning' | 'error';
  live?: 'polite' | 'assertive';
};

export function Notice({ title, children, tone = 'info', live }: NoticeProps) {
  return (
    <div
      className={`bui-notice bui-notice-${tone}`}
      role={
        live === 'assertive'
          ? 'alert'
          : live === 'polite'
            ? 'status'
            : undefined
      }
    >
      {title && <p className="bui-notice-title">{title}</p>}
      <div className="bui-notice-content">{children}</div>
    </div>
  );
}

export type EmptyStateProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
};

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="bui-empty-state">
      <div>
        <h2>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="bui-empty-action">{action}</div>}
    </div>
  );
}

export type StatusBadgeProps = {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
};

export function StatusBadge({ children, tone = 'neutral' }: StatusBadgeProps) {
  return (
    <span className={`bui-status-badge bui-status-${tone}`}>{children}</span>
  );
}

export type ActionBarProps = {
  children: ReactNode;
  align?: 'start' | 'between' | 'end';
};

export function ActionBar({ children, align = 'start' }: ActionBarProps) {
  return <div className={`bui-action-bar bui-action-${align}`}>{children}</div>;
}

export type ProgressStep = {
  label: string;
  description?: string;
};

export type ProgressStepsProps = {
  steps: readonly ProgressStep[];
  current: number;
  label?: string;
  messages?: {
    step?: (position: number, total: number) => string;
    complete?: string;
    current?: string;
  };
};

export function ProgressSteps({
  steps,
  current,
  label = 'Progress',
  messages,
}: ProgressStepsProps) {
  const active = Math.max(1, Math.min(current, steps.length));
  return (
    <nav className="bui-progress" aria-label={label} tabIndex={0}>
      <ol>
        {steps.map((step, index) => {
          const position = index + 1;
          const state =
            position < active
              ? 'complete'
              : position === active
                ? 'current'
                : 'upcoming';
          return (
            <li
              key={`${position}-${step.label}`}
              className={`bui-progress-step bui-progress-${state}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              <span className="bui-progress-marker" aria-hidden="true">
                {state === 'complete' ? '✓' : position}
              </span>
              <span className="bui-progress-copy">
                <span className="bui-progress-meta">
                  {messages?.step?.(position, steps.length) ??
                    `Step ${position} of ${steps.length}`}
                  {state === 'complete' &&
                    ` · ${messages?.complete ?? 'Complete'}`}
                  {state === 'current' &&
                    ` · ${messages?.current ?? 'Current'}`}
                </span>
                <span className="bui-progress-label">{step.label}</span>
                {step.description && (
                  <span className="bui-progress-description">
                    {step.description}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
