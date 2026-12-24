import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Languages,
  Moon,
  RefreshCw,
  Search,
  Server,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import {
  canRoleAccessModule,
  canRoleAccessPortal,
  CanonicalPortalId,
  isAssignmentExpired,
  isModuleAuthorizedForPortal,
  isPortalAssigned,
  MODULE_CATALOG,
  NAVIGATION_GROUPS,
  PortalId,
  PRIMARY_PORTALS,
} from '../../localization/platformCatalog';
import type { AuthorizedNavigationSummary } from '../../lib/foundationStore';
import type { ConsoleSection } from './EnterpriseConsolePortal';
import type { ThemeMode } from '../../context/ThemeContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface UnifiedCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  bn: boolean;
  theme: ThemeMode;
  roles: string[];
  isPlatformAdmin: boolean;
  assignedPortals?: CanonicalPortalId[];
  authorizedModules?: Partial<Record<CanonicalPortalId, string[]>>;
  assignments?: AuthorizedNavigationSummary['assignments'];
  onRevalidatePrivileged?: (targetLabel: string, proceed: () => void) => Promise<void> | void;
  onSelectSection: (section: ConsoleSection) => void;
  onSelectPortal: (portalId: PortalId) => void;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onRefreshTenants: () => void;
  onOpenDocs?: () => void;
  onOpenCommand?: () => void;
}

export const UnifiedCommandPalette: React.FC<UnifiedCommandPaletteProps> = ({
  open,
  onClose,
  bn,
  theme,
  roles,
  isPlatformAdmin,
  assignedPortals = [],
  authorizedModules = {},
  assignments = [],
  onRevalidatePrivileged,
  onSelectSection,
  onSelectPortal,
  onToggleTheme,
  onToggleLocale,
  onRefreshTenants,
  onOpenDocs,
  onOpenCommand,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dialogRef = useFocusTrap<HTMLDivElement>(open, onClose);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const groupMap = useMemo(
    () => new Map(NAVIGATION_GROUPS.map((g) => [g.id, g])),
    [],
  );

  const isPortalUnexpired = (portalId: CanonicalPortalId): boolean => {
    if (!isPortalAssigned(assignedPortals, portalId)) return false;
    if (!assignments || assignments.length === 0) return true;
    const portalGrants = assignments.filter((a) => a.portalId === portalId);
    if (portalGrants.length === 0) return true;
    return portalGrants.some((a) => !isAssignmentExpired(a.expiresAtIso));
  };

  const isModuleUnexpired = (portalId: CanonicalPortalId, moduleId: string): boolean => {
    if (!isPortalUnexpired(portalId)) return false;
    if (!assignments || assignments.length === 0) return true;
    const moduleGrants = assignments.filter(
      (a) => a.portalId === portalId && a.authorizedModules.includes(moduleId),
    );
    if (moduleGrants.length === 0) return true;
    return moduleGrants.some((a) => !isAssignmentExpired(a.expiresAtIso));
  };

  const runNavigationAction = (label: string, privileged: boolean, proceed: () => void) => {
    if (privileged && onRevalidatePrivileged) {
      void onRevalidatePrivileged(label, proceed);
    } else {
      proceed();
    }
    onClose();
  };

  const visiblePortals = useMemo(
    () =>
      PRIMARY_PORTALS.filter(
        (p) =>
          isPortalUnexpired(p.id) &&
          canRoleAccessPortal(roles, isPlatformAdmin, p),
      ),
    [assignedPortals, assignments, roles, isPlatformAdmin],
  );

  const visibleModules = useMemo(
    () =>
      MODULE_CATALOG.filter((m) => {
        if (!isModuleAuthorizedForPortal(assignedPortals, authorizedModules, m.portalId, m.id)) {
          return false;
        }
        if (!isModuleUnexpired(m.portalId, m.id)) return false;
        const portal = PRIMARY_PORTALS.find((p) => p.id === m.portalId);
        if (portal && !canRoleAccessPortal(roles, isPlatformAdmin, portal)) return false;
        return canRoleAccessModule(roles, isPlatformAdmin, m);
      }),
    [assignedPortals, authorizedModules, assignments, roles, isPlatformAdmin],
  );

  const commandAssigned = isPortalUnexpired('command');

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();

    const portalMatches = visiblePortals
      .filter(
        (p) =>
          !q ||
          p.nameEn.toLowerCase().includes(q) ||
          p.nameBn.toLowerCase().includes(q) ||
          p.missionEn.toLowerCase().includes(q) ||
          p.missionBn.toLowerCase().includes(q),
      )
      .map((p) => ({
        key: `portal:${p.id}`,
        category: bn ? 'পোর্টাল' : 'Portal',
        title: bn ? p.nameBn : p.nameEn,
        subtitle: bn ? p.missionBn : p.missionEn,
        code: p.defaultTheme === 'light' ? 'LIGHT' : 'DARK',
        action: () => runNavigationAction(p.id, false, () => onSelectPortal(p.id)),
      }));

    const moduleMatches = visibleModules
      .filter((m) => {
        if (!q) return true;
        const grp = groupMap.get(m.groupId);
        return (
          m.labelEn.toLowerCase().includes(q) ||
          m.labelBn.toLowerCase().includes(q) ||
          m.summaryEn.toLowerCase().includes(q) ||
          m.summaryBn.toLowerCase().includes(q) ||
          (m.code && m.code.toLowerCase().includes(q)) ||
          m.keywords.some((k) => k.toLowerCase().includes(q)) ||
          (grp &&
            (grp.titleEn.toLowerCase().includes(q) || grp.titleBn.toLowerCase().includes(q)))
        );
      })
      .slice(0, q ? 18 : 10)
      .map((m) => {
        const grp = groupMap.get(m.groupId);
        const isPrivileged = Boolean(m.requiresFourEyes || m.id === 'platform_admin');
        return {
          key: `mod:${m.id}`,
          category: grp ? `${grp.number} · ${bn ? grp.titleBn : grp.titleEn}` : bn ? 'মডিউল' : 'Module',
          title: bn ? m.labelBn : m.labelEn,
          subtitle: bn ? m.summaryBn : m.summaryEn,
          code: m.code || '',
          action: () => runNavigationAction(m.id, isPrivileged, () => onSelectSection(m.id)),
        };
      });

    const quickActions = [
      {
        key: 'action:theme',
        category: bn ? 'পছন্দসমূহ' : 'Preferences',
        title:
          theme === 'dark'
            ? bn
              ? 'লাইট থিম চালু করুন'
              : 'Switch to Light Theme'
            : bn
              ? 'ডার্ক থিম চালু করুন'
              : 'Switch to Dark Theme',
        subtitle: bn ? 'বর্তমান সেশনের রঙের মোড পরিবর্তন করুন' : 'Change active console appearance mode',
        code: theme === 'dark' ? 'LIGHT' : 'DARK',
        action: () => {
          onToggleTheme();
          onClose();
        },
      },
      {
        key: 'action:locale',
        category: bn ? 'পছন্দসমূহ' : 'Preferences',
        title: bn ? 'Switch Interface Language to English (EN)' : 'ইন্টারফেস ভাষা বাংলায় পরিবর্তন করুন (বাংলা)',
        subtitle: bn ? 'সমস্ত মেনু ও লেবেল ইংরেজিতে দেখুন' : 'Display navigation and labels in Bengali',
        code: bn ? 'EN' : 'বাংলা',
        action: () => {
          onToggleLocale();
          onClose();
        },
      },
      {
        key: 'action:refresh-tenants',
        category: bn ? 'অ্যাকশন' : 'Action',
        title: bn ? 'সংস্থা ও টেন্যান্ট তালিকা রিফ্রেশ করুন' : 'Refresh Accessible Agencies & Tenants',
        subtitle: bn ? 'সার্ভার থেকে সর্বশেষ অনুমোদিত টেন্যান্ট লোড করুন' : 'Reload authorized tenant bindings from backend',
        code: 'SYNC',
        action: () => {
          onRefreshTenants();
          onClose();
        },
      },
      ...(commandAssigned
        ? [
            {
              key: 'action:command',
              category: bn ? 'পোর্টাল' : 'Portal',
              title: bn ? 'ন্যাশনাল কমান্ড পোর্টাল' : 'Open National Command Portal',
              subtitle: bn
                ? 'জাতীয় সাইবার কমান্ড, সংস্থা সমন্বয়, CII তদারকি ও প্ল্যাটফর্ম গভর্নেন্স'
                : 'National cyber command, multi-agency coordination, CII oversight & platform governance',
              code: 'CMD',
              action: () =>
                runNavigationAction('command', true, () => {
                  if (onOpenCommand) {
                    onOpenCommand();
                  } else {
                    window.location.assign('/command');
                  }
                }),
            },
          ]
        : []),
      {
        key: 'action:docs',
        category: bn ? 'ডকুমেন্টেশন' : 'Documentation',
        title: bn ? 'GovShield অপারেটর ম্যানুয়াল' : 'Open GovShield Operator Manual',
        subtitle: bn ? 'বাইলিঙ্গুয়াল প্লেবুক, API ও রেফারেন্স গাইড' : 'Bilingual operator runbooks, API contracts & guides',
        code: 'DOCS',
        action: () => {
          if (onOpenDocs) {
            onOpenDocs();
          } else {
            window.location.assign('/docs');
          }
          onClose();
        },
      },
    ].filter(
      (a) =>
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q),
    );

    return [...portalMatches, ...moduleMatches, ...quickActions];
  }, [
    query,
    visiblePortals,
    visibleModules,
    commandAssigned,
    groupMap,
    bn,
    theme,
    onSelectPortal,
    onSelectSection,
    onToggleTheme,
    onToggleLocale,
    onRefreshTenants,
    onOpenDocs,
    onOpenCommand,
    onRevalidatePrivileged,
    onClose,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredItems.length > 0 ? (prev + 1) % filteredItems.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredItems.length > 0 ? (prev - 1 + filteredItems.length) % filteredItems.length : 0,
        );
      } else if (e.key === 'Enter' && filteredItems[selectedIndex]) {
        e.preventDefault();
        filteredItems[selectedIndex].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filteredItems, selectedIndex, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={bn ? 'কমান্ড প্যালেট ও মডিউল অনুসন্ধান' : 'Command Palette and Module Search'}
      className="fixed inset-0 z-[var(--z-modal)] flex items-start justify-center bg-slate-950/70 px-4 pt-[10vh]"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="w-full max-w-2xl rounded-xl border border-[var(--gs-border-strong)] bg-[var(--surface-elevated)] gs-card-elevated shadow-2xl overflow-hidden focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--gs-border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--gs-text-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            data-autofocus="true"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="gs-command-palette-listbox"
            aria-activedescendant={
              filteredItems[selectedIndex] ? `gs-cmd-opt-${selectedIndex}` : undefined
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              bn
                ? 'অনুমোদিত পোর্টাল, মডিউল বা অ্যাকশন খুঁজুন...'
                : 'Search authorized portals, modules, or actions...'
            }
            className="flex-1 bg-transparent text-sm text-[var(--gs-text-primary)] placeholder:text-[var(--gs-text-muted)] focus:outline-none"
          />
          <kbd className="hidden sm:inline-block rounded border border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--gs-text-muted)]">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label={bn ? 'অনুসন্ধান বন্ধ করুন' : 'Close search'}
            className="p-1 text-[var(--gs-text-muted)] hover:text-[var(--gs-text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          id="gs-command-palette-listbox"
          role="listbox"
          aria-label={bn ? 'কমান্ড ফলাফল' : 'Command results'}
          className="max-h-[60vh] overflow-y-auto divide-y divide-[var(--gs-border)]"
        >
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--gs-text-muted)]">
              {bn
                ? 'কোনো অনুমোদিত পোর্টাল বা মডিউল পাওয়া যায়নি।'
                : 'No authorized portals, modules, or actions matched your query.'}
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  id={`gs-cmd-opt-${idx}`}
                  role="option"
                  aria-selected={active}
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.action}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-subtle)] text-[var(--gs-text-primary)]'
                      : 'text-[var(--gs-text-primary)] hover:bg-[var(--gs-bg-secondary)]'
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-3">
                    <span className="shrink-0 text-[var(--gs-text-muted)]">
                      {item.key === 'action:theme' ? (
                        theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />
                      ) : item.key === 'action:locale' ? (
                        <Languages className="h-4 w-4" />
                      ) : item.key === 'action:refresh-tenants' ? (
                        <RefreshCw className="h-4 w-4" />
                      ) : item.key === 'action:command' ? (
                        <Server className="h-4 w-4" />
                      ) : item.key === 'action:docs' ? (
                        <BookOpen className="h-4 w-4" />
                      ) : (
                        <Shield className="h-4 w-4 text-[var(--accent-primary)]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold truncate">{item.title}</span>
                        <span className="text-[11px] text-[var(--gs-text-muted)] truncate hidden sm:inline">
                          · {item.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--gs-text-secondary)] truncate mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.code && (
                      <span className="font-mono text-[10px] text-[var(--gs-text-muted)]">
                        {item.code}
                      </span>
                    )}
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--gs-text-muted)]" aria-hidden="true" />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[var(--gs-border)] bg-[var(--gs-bg-secondary)] px-4 py-2 text-[11px] text-[var(--gs-text-muted)]">
          <span>
            {bn
              ? '↑↓ নেভিগেট · Enter খুলুন · আপনার নির্ধারিত পোর্টাল ও যাচাইকৃত ভূমিকা অনুযায়ী ফিল্টারকৃত'
              : '↑↓ Navigate · Enter Open · Filtered by assigned portals & verified role'}
          </span>
          <span className="font-mono tabular-nums">{filteredItems.length}</span>
        </div>
      </div>
    </div>
  );
};
