import type { ComponentProps, ReactNode } from 'react';

export type FormFieldProps = {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
};

/** Groups a native form control with its visible label and supporting text. */
export function FormField({
  label,
  description,
  error,
  children,
}: FormFieldProps) {
  return (
    <label className="bui-field">
      <span>{label}</span>
      {children}
      {description && <span className="bui-field-note">{description}</span>}
      {error && <span className="bui-field-error">{error}</span>}
    </label>
  );
}

export type TextInputProps = ComponentProps<'input'>;

export function TextInput({ className, ...props }: TextInputProps) {
  return (
    <input
      className={['bui-input', className].filter(Boolean).join(' ')}
      {...props}
    />
  );
}

export type SelectInputProps = ComponentProps<'select'>;

export function SelectInput({ className, ...props }: SelectInputProps) {
  return (
    <select
      className={['bui-input', className].filter(Boolean).join(' ')}
      {...props}
    />
  );
}

export type ActionButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
};

export function ActionButton({
  className,
  variant = 'primary',
  ...props
}: ActionButtonProps) {
  return (
    <button
      className={['bui-button', `bui-button-${variant}`, className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    />
  );
}
