import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function Input({ label, error, id, className = '', ...props }: InputProps) {
  const inputId = id || label.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="flex flex-col gap-[6px]">
      <label
        htmlFor={inputId}
        className="text-[10px] font-normal uppercase leading-[1.6] tracking-[0.04em] text-ink"
      >
        {label}
      </label>
      <input
        id={inputId}
        {...props}
        className={`border border-ink bg-bone px-[10px] py-[10px] text-[14px] font-normal leading-[1.2] text-ink placeholder:text-ink/40 focus:outline-none ${className}`}
      />
      {error && (
        <span role="alert" className="text-[10px] font-medium leading-[1.6] text-ink">
          [ERRO] {error}
        </span>
      )}
    </div>
  );
}

