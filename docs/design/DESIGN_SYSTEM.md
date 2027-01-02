# GovShield AI — Canonical Enterprise Design System Specification (v2.0)

**Scope:** Authoritative visual, typographic, spatial, interaction, and accessibility contract synchronized across all three frontend surfaces:
1. Root SPA (`src/index.css`, `src/site/*`, `src/components/*`)
2. Standalone Operational Console (`apps/console/src/app/globals.css`, `apps/console/src/components/*`)
3. Standalone Corporate Web (`apps/corporate-web/src/app/globals.css`, `apps/corporate-web/src/components/*`)

---

## 1. Color Token Contract (60-30-10 Sovereign Palette, WCAG 2.2 AA)

| Token | Dark Theme (`[data-theme="dark"]`) | Light Theme (`[data-theme="light"]`) | Purpose |
| :--- | :--- | :--- | :--- |
| `--background` | `#0a0b0d` | `#f6f5f1` | Application canvas |
| `--surface` | `#111316` | `#ffffff` | Primary cards, sidebars, headers, tables |
| `--surface-secondary` | `#171a1e` | `#eeece5` | Nested sections, zebra rows, secondary controls |
| `--surface-elevated` | `#1d2127` | `#ffffff` | Modals, drawers, popovers, dropdowns |
| `--surface-subtle` | `#0e1013` | `#faf9f6` | Recessed code wells, subtle inset strips |
| `--border-subtle` | `#23272e` | `#e2dfd7` | Hairline structural card & table dividers |
| `--border-default` | `#2f353f` | `#cdc9be` | Standard input & control borders |
| `--border-strong` | `#424a57` | `#9e998d` | Hover states, emphasized frames |
| `--text-primary` | `#f3f2ee` | `#121312` | Primary headings & data values (WCAG 2.2 AA/AAA) |
| `--text-secondary` | `#b6b5ae` | `#3b3c3a` | Body copy & descriptions (WCAG 2.2 AA/AAA) |
| `--text-muted` | `#8f8e87` | `#595954` | Metadata, timestamps, helper text (WCAG 2.2 AA) |
| `--accent-primary` | `#2eb88a` | `#0f4c3a` | Sovereign Emerald primary actions & focus ring |
| `--accent-primary-hover` | `#43ce9f` | `#0a382a` | Primary button hover |
| `--accent-primary-fg` | `#05140e` | `#ffffff` | Text on `--accent-primary` |
| `--accent-subtle` | `rgba(46, 184, 138, 0.12)` | `rgba(15, 76, 58, 0.08)` | Accent icon wells & active indicators |
| `--nav-active-bg` | `#1f242b` | `#e8e5dc` | Active navigation item (neutral surface, no green block fatigue) |
| `--nav-active-text` | `#f3f2ee` | `#121312` | Active navigation item foreground |
| `--status-success` | `#3fd19d` | `#0f5c44` | Verified / Nominal / Passed |
| `--status-warning` | `#f0b429` | `#8f4408` | Medium / Pending Approval / Degraded |
| `--status-high` | `#f59042` | `#b83c0c` | High severity alerts |
| `--status-danger` | `#f26b6b` | `#b31b25` | Critical / Tamper Detected / Failing |
| `--status-info` | `#5ab2f5` | `#0d5c8f` | Telemetry / Informational notices |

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
