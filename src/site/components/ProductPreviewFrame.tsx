import React from 'react';
import { ArrowRight, CheckCircle2, Lock, Shield, Terminal, FileSearch, Layers, BarChart3 } from 'lucide-react';
import { SiteLocale } from '../../localization/siteContent';
import { ProductSpec } from '../../localization/corporateCatalog';

interface ProductPreviewFrameProps {
  product: ProductSpec;
  locale: SiteLocale;
  onExploreProduct?: () => void;
  compact?: boolean;
}

const PRODUCT_ICONS = {
  'soc-analyst-console': Shield,
  'ai-forensic-studio': FileSearch,
  'ai-rule-builder': Terminal,
  'executive-ciso': BarChart3,
};

export const ProductPreviewFrame: React.FC<ProductPreviewFrameProps> = ({
  product,
  locale,
  onExploreProduct,
  compact = false,
}) => {
  const bn = locale === 'bn';
  const Icon = PRODUCT_ICONS[product.slug] ?? Layers;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-secondary)] text-[var(--text-primary)] overflow-hidden transition-colors gs-card-elevated">
      {/* Window Chrome */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 bg-[var(--accent-subtle)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/25">
            <Icon className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
              {product.name[locale]}
            </div>
            <div className="text-[11px] truncate text-[var(--text-muted)]">
              {bn
                ? 'যাচাইকৃত মডিউল কাঠামো · অথেনটিকেটেড পোর্টাল'
                : 'Verified Module Structure · Authenticated Portal'}
            </div>
          </div>
        </div>
        <span className="text-[11px] font-mono whitespace-nowrap shrink-0 flex items-center gap-1 text-[var(--accent-primary)]">
          <Lock className="w-3 h-3" aria-hidden="true" />
          <span>{bn ? 'সুরক্ষিত পোর্টাল' : 'Authenticated Portal'}</span>
        </span>
      </div>

      {/* Structured Workspace Schematic */}
      <div className={compact ? 'p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {product.previewModules.map((mod, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface)] space-y-1.5"
            >
              <div className="text-[11px] font-mono font-medium text-[var(--accent-primary)]">
                {mod.tag}
              </div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {mod.label[locale]}
              </div>
              <p className="text-xs leading-[1.55] text-[var(--text-secondary)]">
                {mod.detail[locale]}
              </p>
            </div>
          ))}
        </div>

        {/* Verified Capability Verification Strip */}
        <div className="pt-3.5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <CheckCircle2
              className="w-4 h-4 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span className="text-[var(--text-secondary)]">{product.apiSurfaceNote[locale]}</span>
          </div>
          {onExploreProduct && (
            <button
              type="button"
              onClick={onExploreProduct}
              className="inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer text-[var(--accent-primary)] hover:text-[var(--accent-primary-hover)] transition-colors"
            >
              <span>{bn ? 'বিস্তারিত স্পেসিফিকেশন' : 'View Product Details'}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
