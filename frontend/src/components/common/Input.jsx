import React from 'react';

export const Input = ({
  label,
  error,
  hint,
  className = '',
  id,
  ...props
}) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label
          htmlFor={id}
          className="text-xs font-medium text-ink-secondary"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full px-3.5 py-2 bg-surface border text-sm text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors disabled:opacity-50 ${
          error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : 'border-line'
        } ${className}`}
        {...props}
      />
      {hint && !error && (
        <span className="text-xs text-ink-muted">{hint}</span>
      )}
      {error && (
        <span className="text-xs text-red-500 font-medium">{error}</span>
      )}
    </div>
  );
};
