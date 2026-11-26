import React from 'react';

interface HairlineDividerProps {
  className?: string;
}

export function HairlineDivider({ className = '' }: HairlineDividerProps) {
  return <hr className={`w-full border-0 border-t border-ink ${className}`} />;
}

