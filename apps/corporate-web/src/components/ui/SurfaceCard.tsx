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
      className={`bg-[var(--surface)] border border-[var(--border-subtle)] gs-card-elevated rounded-lg p-6 transition-colors duration-[var(--duration-base)] hover:border-[var(--border-strong)] ${className}`}
    >
      {children}
    </Tag>
  );
}
