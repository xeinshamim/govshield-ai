import React from 'react';

interface SurfaceCardProps {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'article' | 'section';
}

export function SurfaceCard({ children, className = '', as = 'div' }: SurfaceCardProps) {
  const Tag = as;
  return (
    <Tag
      className={`bg-[#111827] border border-slate-800 rounded-lg p-6 transition-colors duration-200 hover:border-slate-700 ${className}`}
    >
      {children}
    </Tag>
  );
}
