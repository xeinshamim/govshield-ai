# GovShield AI — Enterprise Design System Audit

- **Audit Date:** 2026-12-22
- **Commit / Workspace Ref:** Workspace Container Snapshot (`/app/applet`)
- **Scope:** Canonical design tokens (`src/index.css`), shared UI primitives (`src/components/ui/PlatformPrimitives.tsx`, `SecurityDialogs.tsx`), Dark/Light theme parity (`src/context/ThemeContext.tsx`).

---

## 1. Canonical Design Token Inventory (`src/index.css`)

| Token Category | Dark Theme (`[data-theme="dark"]`) | Light Theme (`[data-theme="light"]`) | Contrast / Governance Status |
|---|---|---|---|
| **Canvas / Surfaces** | `--background: #080c14`, `--surface: #0d131f`, `--surface-secondary: #111927`, `--surface-elevated: #162033` | `--background: #f8fafc`, `--surface: #ffffff`, `--surface-secondary: #f1f5f9`, `--surface-elevated: #ffffff` | Verified consistent hierarchy |
| **Borders** | `--border-subtle: #1e293b`, `--border-strong: #334155` | `--border-subtle: #e2e8f0`, `--border-strong: #cbd5e1` | Verified clear surface boundaries |
| **Typography** | `--text-primary: #f1f5f9`, `--text-secondary: #94a3b8`, `--text-muted: #8b9bb4` | `--text-primary: #0f172a`, `--text-secondary: #475569`, `--text-muted: #526074` | Meets WCAG 2.2 AA contrast |
| **Primary Accent** | `--accent-primary: #10b981` (8.2:1 on dark canvas) | `--accent-primary: #047857` (5.48:1 on white) | Meets WCAG 2.2 AA (>= 4.5:1) |
| **Semantic Status** | `--status-success: #34d399`, `--status-warning: #fbbf24`, `--status-danger: #f87171`, `--status-info: #38bdf8` | `--status-success: #047857`, `--status-warning: #b45309`, `--status-danger: #b91c1c`, `--status-info: #0369a1` | Paired with icons + text labels (never color alone) |
| **Z-Index Scale** | `--z-base: 0`, `--z-sticky: 20`, `--z-header: 30`, `--z-dropdown: 40`, `--z-drawer: 50`, `--z-modal: 60`, `--z-toast: 70`, `--z-skip-link: 100` | Shared across themes | Zero modal/popover stacking collisions |
| **Focus Ring** | `2px solid var(--accent-primary)` with `2px` offset on `:focus-visible` | Shared across themes | High visibility in both themes |

---

## 2. Typography & Bilingual Optical Normalization (UI-UX-01)

- **Fonts:** Self-hosted `@fontsource/plus-jakarta-sans` (Latin UI), `@fontsource/hind-siliguri` (Bengali UI), `@fontsource/jetbrains-mono` (hashes, CVEs, Sigma YAML, CLI).
- **Remediation Applied (`src/index.css`):** Extended `html[lang="bn"]` optical line-height (`1.65`) to `th`, `button`, and `.bn-dense-label`, and enforced a `0.75rem` (`12px`) minimum font floor with `1.55` line-height on dense Bengali badges (`text-[10px]`, `text-[11px]`) to prevent matra/diacritic clipping.

---

## 3. Shared Primitive Compliance

- `SeverityBadge` & `StatusBadge`: Pair icon/dot geometry + explicit text labels with semantic tokens.
- `ConfirmationDialog` & `ModalDialog`: Enforce `role="dialog"`, `aria-modal="true"`, `useFocusTrap`, Escape dismissal, and explicit destructive visual differentiation.
- `MetricTile`: Displays explicit `sourceLabel` and `unavailableLabel` (never silently renders missing data as `0`).
