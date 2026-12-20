import React from 'react';

interface SiteLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'> {
  href: string;
  onNavigate: (path: string) => void;
  children: React.ReactNode;
}

/**
 * Semantic anchor wrapper for SPA corporate navigation.
 * Preserves middle-click, Cmd/Ctrl+click, right-click open-in-new-tab, and search crawler href discovery.
 */
export const SiteLink: React.FC<SiteLinkProps> = ({ href, onNavigate, children, ...rest }) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(href);
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
};
