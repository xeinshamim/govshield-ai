import React, { useState } from 'react';
import { getInitials } from '../../utils/enterpriseFormat';

interface AvatarProps {
  name?: string | null;
  src?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-6 w-6 text-[10px]',
  md: 'h-8 w-8 text-xs',
  lg: 'h-10 w-10 text-sm',
};

/**
 * Shared Avatar with graceful initials fallback on missing or broken image URLs.
 */
export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const initials = getInitials(name, 'GS');

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name || 'Operator avatar'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-[var(--border-subtle)] shrink-0 ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={name || 'Operator avatar'}
      className={`${SIZE_CLASSES[size]} rounded-full inline-flex items-center justify-center font-semibold bg-[var(--accent-subtle)] text-[var(--accent-primary)] border border-[var(--border-subtle)] shrink-0 select-none ${className}`}
    >
      {initials}
    </span>
  );
};
