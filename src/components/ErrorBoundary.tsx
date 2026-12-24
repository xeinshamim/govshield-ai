import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    const msg = error?.message || '';
    let sanitizedCode = 'ERR_RENDER_BOUNDARY';
    try {
      const parsed = JSON.parse(msg) as { correlationId?: string; operationType?: string };
      if (parsed?.correlationId) {
        sanitizedCode = `${parsed.operationType?.toUpperCase() || 'SYNC'} · ${parsed.correlationId}`;
      }
    } catch {
      if (/permission|denied|unauthorized/i.test(msg)) {
        sanitizedCode = 'ERR_AUTHORIZATION_DENIED';
      } else if (/network|fetch|offline/i.test(msg)) {
        sanitizedCode = 'ERR_NETWORK_UNAVAILABLE';
      }
    }
    return {
      hasError: true,
      errorMessage: sanitizedCode,
    };
  }

  private static readonly STALE_RELOAD_KEY = 'govshield:stale_chunk_reload_at';

  private static isStaleModuleMismatch(error: Error): boolean {
    const msg = error?.message || '';
    return (
      /Cannot read properties of null \(reading 'use[A-Z]/.test(msg) ||
      /Failed to fetch dynamically imported module/i.test(msg) ||
      /Importing a module script failed/i.test(msg) ||
      /Outdated Optimize Dep/i.test(msg)
    );
  }

  public componentDidCatch(error: Error, _errorInfo: ErrorInfo) {
    console.error('GovShield ErrorBoundary triggered:', error?.name || 'ApplicationError');
    if (typeof window !== 'undefined' && ErrorBoundary.isStaleModuleMismatch(error)) {
      try {
        const last = Number(window.sessionStorage.getItem(ErrorBoundary.STALE_RELOAD_KEY) || '0');
        const now = Date.now();
        if (!Number.isFinite(last) || now - last > 15_000) {
          window.sessionStorage.setItem(ErrorBoundary.STALE_RELOAD_KEY, String(now));
          window.location.reload();
        }
      } catch {
        // Ignore sessionStorage restrictions in private iframes
      }
    }
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--background)] text-[var(--text-primary)] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[var(--surface)] border border-[var(--border-subtle)] rounded-lg p-6 space-y-4 shadow-sm">
            <div className="flex items-center gap-3 text-[var(--status-danger)]">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold text-[var(--text-primary)]">
                সিস্টেম ত্রুটি শনাক্ত হয়েছে / System Error Detected
              </h1>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
              ডেটা সিঙ্ক বা রেন্ডারিংয়ে অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় লোড করুন অথবা আবার সাইন ইন করুন।
            </p>
            <div className="bg-[var(--surface-secondary)] border border-[var(--border-subtle)] rounded p-3 font-mono text-xs text-[var(--text-secondary)] break-words">
              Reference: {this.state.errorMessage || 'ERR_RENDER_BOUNDARY'}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-md bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:bg-[var(--accent-primary-hover)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              পুনরায় লোড করুন / Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
