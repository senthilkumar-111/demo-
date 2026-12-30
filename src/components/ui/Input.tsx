import React, { useId } from 'react';
import { AlertCircle } from 'lucide-react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string | null;
}

export function Input({ label, helperText, error, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;
  const errorId = `${inputId}-error`;

  const describedBy = [helperText ? helperId : null, error ? errorId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <label htmlFor={inputId} className="text-sm font-semibold text-agri-text">
        {label}
        {props.required && (
          <span className="text-agri-error ml-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
        className={[
          'min-h-[48px] w-full px-3.5 py-2.5 rounded-sm text-base bg-agri-surface text-agri-text',
          'border transition-colors placeholder:text-agri-muted/70',
          error ? 'border-2 border-agri-error bg-agri-error-bg/30' : 'border-agri-border-strong',
          'disabled:bg-agri-surface-alt disabled:cursor-not-allowed',
          className,
        ].join(' ')}
        {...props}
      />
      {helperText && !error && (
        <p id={helperId} className="text-sm text-agri-muted">
          {helperText}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-sm font-medium text-agri-error">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
