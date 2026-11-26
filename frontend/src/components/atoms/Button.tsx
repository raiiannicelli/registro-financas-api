import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  fullWidth?: boolean;
}

export function Button({ children, fullWidth = false, className = '', ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={`border border-ink bg-transparent px-[20px] py-[10px] text-[14px] font-medium leading-[1.2] tracking-[-0.02em] text-ink transition-opacity hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-40 ${
        fullWidth ? 'w-full' : ''
      } ${className}`}
    >
      {children}
    </button>
  );
}

