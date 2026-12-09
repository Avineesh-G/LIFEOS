import React from 'react';
import { X } from '../tokens/icons';

export interface TextFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  onClear?: () => void;
  leadingIcon?: React.ReactNode;
}

export function TextField({
  label,
  error,
  value,
  onChange,
  onClear,
  leadingIcon,
  className = '',
  ...props
}: TextFieldProps) {
  const hasValue = Boolean(value && String(value).length > 0);

  return (
    <div className="w-full flex flex-col gap-1.5">
      {label && <label className="text-[12px] font-medium text-[rgba(235,235,245,0.62)] pl-1">{label}</label>}
      <div
        className={`relative flex items-center glass-flat rounded-[13px] px-3.5 h-[40px] transition-colors ${className}`}
      >
        {leadingIcon && <div className="text-[rgba(235,235,245,0.50)] mr-2 shrink-0">{leadingIcon}</div>}
        <input
          value={value}
          onChange={onChange}
          className="w-full bg-transparent text-[14.5px] text-white placeholder-[rgba(235,235,245,0.32)] focus:outline-none"
          {...props}
        />
        {hasValue && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="p-1 rounded-full text-[rgba(235,235,245,0.40)] hover:text-white transition-colors"
          >
            <X size={16} weight="bold" />
          </button>
        )}
      </div>
      {error && <span className="text-xs text-[var(--app-accent-text,#93C5FD)] pl-1 font-medium">{error}</span>}
    </div>
  );
}
