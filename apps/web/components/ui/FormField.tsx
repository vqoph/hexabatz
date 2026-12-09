import clsx from 'clsx';
import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  htmlFor?: string;
  error?: string;
  children: ReactNode;
}

export function FormField({ label, htmlFor, error, children }: FormFieldProps) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className={clsx([
          // Display
          'block',
          // Typography
          'text-sm font-semibold text-text-primary',
          // Spacing
          'mb-2',
        ])}
      >
        {label}
      </label>
      {children}
      {error && (
        <p
          className={clsx([
            // Spacing
            'mt-1',
            // Typography
            'text-sm text-danger',
          ])}
        >
          {error}
        </p>
      )}
    </div>
  );
}

type FieldSize = 'md' | 'sm';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  error?: boolean;
  /** Compact (`sm`) for dense chrome like the find bar; default `md`. */
  size?: FieldSize;
}

const fieldBase = [
  // Sizing
  'w-full',
  // Colors
  'bg-surface-solid text-text-primary',
  // Borders
  'border rounded-lg',
  // Effects
  'shadow-sm',
  // Transitions
  'transition-all duration-200',
  // Interactivity
  'hover:border-border-strong focus:outline-none focus:ring-2 focus:border-transparent',
] as const;

const fieldSizeClass: Record<FieldSize, string> = {
  md: 'px-4 py-3',
  sm: 'px-3 py-[0.45rem] text-sm',
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { error, size = 'md', className, ...props },
  ref,
) {
  return (
    <input
      ref={ref}
      className={clsx(
        fieldBase,
        fieldSizeClass[size],
        error ? 'border-danger focus:ring-danger' : 'border-border-strong focus:ring-accent',
        className,
      )}
      {...props}
    />
  );
});

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export function Textarea({ error, className, ...props }: TextareaProps) {
  return (
    <textarea
      className={clsx(
        fieldBase,
        fieldSizeClass.md,
        // Typography
        'font-mono text-sm',
        error ? 'border-danger focus:ring-danger' : 'border-border-strong focus:ring-accent',
        className,
      )}
      {...props}
    />
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export function Select({ error, className, children, ...props }: SelectProps) {
  return (
    <select
      className={clsx(
        fieldBase,
        fieldSizeClass.md,
        error ? 'border-danger focus:ring-danger' : 'border-border-strong focus:ring-accent',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'>;

/** Compact checkbox using the accent token for the checked state. */
export function Checkbox({ className, ...props }: CheckboxProps) {
  return <input type="checkbox" className={clsx('size-4 accent-accent', className)} {...props} />;
}
