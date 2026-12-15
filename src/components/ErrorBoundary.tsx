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
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('GovShield ErrorBoundary caught:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let parsedReason = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          parsedReason = `${parsed.operationType?.toUpperCase() || 'SYNC'} (${parsed.path || 'workspace'}): ${parsed.error}`;
        }
      } catch {
        // plain string message
      }

      return (
        <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#111827] border border-slate-800 rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-semibold text-slate-100">
                সিস্টেম ত্রুটি শনাক্ত হয়েছে / System Error Detected
              </h1>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              ডেটা সিঙ্ক বা রেন্ডারিংয়ে অপ্রত্যাশিত সমস্যা হয়েছে। অনুগ্রহ করে পুনরায় লোড করুন অথবা আবার সাইন ইন করুন।
            </p>
            <div className="bg-[#0B1120] border border-slate-800 rounded p-3 font-mono text-xs text-slate-400 break-words">
              {parsedReason}
            </div>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors cursor-pointer whitespace-nowrap"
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
