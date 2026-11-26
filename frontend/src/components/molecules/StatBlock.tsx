import React from 'react';

interface StatBlockProps {
  label: string;
  value: string;
  caption?: string;
}

export function StatBlock({ label, value, caption }: StatBlockProps) {
  return (
    <div className="flex flex-col justify-between border border-ink p-[20px]">
      <span className="text-[10px] font-normal uppercase leading-[1.6] text-ink">
        {label}
      </span>
      <p className="mt-[10px] text-[24px] font-bold leading-[1.0] tracking-[-0.03em] text-ink">
        {value}
      </p>
      {caption && (
        <span className="mt-[6px] text-[10px] font-normal leading-[1.6] text-ink/70">
          {caption}
        </span>
      )}
    </div>
  );
}

