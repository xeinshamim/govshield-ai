# GovShield AI — Canonical Enterprise Design System Specification (v2.0)

**Scope:** Authoritative visual, typographic, spatial, interaction, and accessibility contract synchronized across all three frontend surfaces:
1. Root SPA (`src/index.css`, `src/site/*`, `src/components/*`)
2. Standalone Operational Console (`apps/console/src/app/globals.css`, `apps/console/src/components/*`)
3. Standalone Corporate Web (`apps/corporate-web/src/app/globals.css`, `apps/corporate-web/src/components/*`)

---

## 1. Color Token Contract (60-30-10 Sovereign Palette, WCAG 2.2 AA)

| Token | Dark Theme (`[data-theme="dark"]`) | Light Theme (`[data-theme="light"]`) | Purpose |
| :--- | :--- | :--- | :--- |
| `--background` | `#080c14` | `#f6f8fb` | Application canvas |
| `--surface` | `#0d131f` | `#ffffff` | Primary cards, sidebars, headers, tables |
| `--surface-secondary` | `#111927` | `#eff3f8` | Nested sections, zebra rows, secondary controls |
| `--surface-elevated` | `#162033` | `#ffffff` | Modals, drawers, popovers, dropdowns |
| `--surface-subtle` | `#0a101b` | `#f8fafc` | Recessed code wells, subtle inset strips |
| `--border-subtle` | `#1e293b` | `#dde4ee` | Hairline structural card & table dividers |
| `--border-default` | `#26354d` | `#cbd5e1` | Standard input & control borders |
| `--border-strong` | `#334155` | `#94a3b8` | Hover states, emphasized frames |
| `--text-primary` | `#f1f5f9` | `#0f172a` | Primary headings & data values (`> 15:1` AA/AAA) |
| `--text-secondary` | `#b6c3d5` | `#334155` | Body copy & descriptions (`> 9:1` AA/AAA) |
| `--text-muted` | `#8b9bb4` | `#526074` | Metadata, timestamps, helper text (`> 5.5:1` AA) |
| `--accent-primary` | `#10b981` | `#047857` | Sovereign Emerald primary actions & focus ring |
| `--accent-primary-hover` | `#34d399` | `#065f46` | Primary button hover |
| `--accent-primary-fg` | `#04120c` | `#ffffff` | Text on `--accent-primary` |
| `--accent-subtle` | `rgba(16, 185, 129, 0.14)` | `rgba(4, 120, 87, 0.09)` | Accent icon wells & active indicators |
| `--nav-active-bg` | `#1e293b` | `#e9eff6` | Active navigation item (neutral surface, no green block fatigue) |
| `--nav-active-text` | `#f8fafc` | `#0f172a` | Active navigation item foreground |
| `--status-success` | `#34d399` | `#047857` | Verified / Nominal / Passed |
| `--status-warning` | `#fbbf24` | `#92400e` | Medium / Pending Approval / Degraded |
| `--status-high` | `#fb923c` | `#c2410c` | High severity alerts |
| `--status-danger` | `#f87171` | `#b91c1c` | Critical / Tamper Detected / Failing |
| `--status-info` | `#38bdf8` | `#0369a1` | Telemetry / Informational notices |

---

## 2. Typography (Bilingual English + Bengali Parity)

- **Latin Sans:** `"Plus Jakarta Sans", "Hind Siliguri", system-ui, sans-serif`
- **Bengali Sans (`html[lang="bn"]`):** `"Hind Siliguri", "Plus Jakarta Sans", system-ui, sans-serif`
- **Technical Monospace:** `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace`
- **Strict Rules:**
  - Minimum readable body/table size: **`12px` (`0.75rem`)**. Never author `8px`/`9px`/`10px` body text.
  - Under `html[lang="bn"]`, enforce `line-height: 1.65`, `letter-spacing: 0`, and minimum `0.75rem` optical floor to prevent matra/juktakkhor clipping.
  - All numerical metrics, timestamps, IP addresses, SHA-256 hashes, and table metrics must use `tabular-nums`.
  - Use clean sentence/title case for labels; avoid noisy all-caps micro-labels.

---

## 3. Spacing, Radius, Elevation & Motion

- **Spacing Scale:** `4px` base (`4, 8, 12, 16, 20, 24, 32, 48, 64px`).
- **Layout Max-Widths:** Corporate Website `1280px`; Documentation prose `72ch`; Operational Consoles fluid up to `1680px`.
- **Radius Tokens:** `--radius-sm` (`4px`), `--radius-control` (`6px`), `--radius-card` (`8px`), `--radius-modal` (`12px`).
- **Borders:** Crisp `1px` hairline structural borders. No decorative `border-l-4` / `border-l-2` stripes on cards or rows.
- **Elevation:** `--shadow-surface`, `--shadow-dropdown`, `--shadow-modal`. Dark mode uses hairline top highlights (`.gs-card-elevated`).
- **Motion:** Compositor-only (`transform`, `opacity`, `background-color`, `border-color`) within `--duration-fast` (`120ms`) and `--duration-base` (`180ms`), honoring `@media (prefers-reduced-motion: reduce)`.
- **Intentionally Dark Terminals:** Wrap CLI terminals, Sigma/YAML editors, and dark code windows in `.gs-dark-terminal` so they remain crisp dark terminals in Light mode and convert to high-contrast ink in `@media print`.

---

## 4. Portal-Specific Spatial Grammar (7 Distinct Experiences)

1. **Corporate Website:** Institutional 1280px editorial showcase with native Light/Dark surface parity, asymmetric 60/40 hero, and dedicated `.gs-dark-terminal` architectural preview frames.
2. **Documentation Portal:** 3-column workstation (`260px` collapsible nav tree | `72ch` prose column | `220px` sticky "On This Page" outline).
3. **Command Portal:** Strategic national CII oversight deck — compact posture ticker + 65/35 split separating operational workspace from pending 4-Eyes approvals & sovereign audit ledger.
4. **SOC Analyst Console:** High-density triage layout (`density="compact"`) — compact telemetry strip + tabular stream and master-detail alert/OCSF triage.
5. **AI Forensic Studio:** Evidence-first investigation layout — Chain-of-Custody integrity header + clear visual boundary between verified cryptographic evidence and AI hypotheses requiring human sign-off.
6. **AI Rule Builder:** Dual-pane detection IDE — `.gs-dark-terminal` Sigma/YAML authoring pane paired with live positive/negative fixture test bench and 4-Eyes signing gate.
7. **Executive CISO & Governance:** Boardroom scorecard (`density="executive"`) — generous spacing, 4-pillar sovereign health posture, ISO 27001 attestation `DataTable`, PQC readiness, and print-ready governance exports.

---

## 5. Accessibility Standards (WCAG 2.2 AA)

- `:focus-visible` `2px solid var(--accent-primary)` with `2px` offset on every interactive control.
- Skip-to-content link (`.gs-skip-link`) in all 3 applications.
- React `useId()` for every `role="dialog"` `aria-labelledby` / `aria-describedby` relationship (zero duplicate ID collisions).
- Roving tabindex (`ArrowLeft`/`ArrowRight`/`Home`/`End`) on all tablists.
- Minimum `44×44px` mobile touch targets and `16px` mobile input floor to prevent iOS Safari forced zoom.
- Full `@media (forced-colors: active)` and `@media (prefers-reduced-motion: reduce)` parity across all 3 stylesheets.
