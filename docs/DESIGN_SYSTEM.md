# CYBERSHIELD AI 2.0 — Design System Specification

> **Official Identity:** Midnight Blue + Signal Blue + Threat Red (Refined after Phase 3)  
> **Source Tokens:** `src/index.css` and `tailwind.config.ts`

---

## 1. Official Colour Palette

| Token Name | HEX | HSL Token | Purpose |
|---|---|---|---|
| **Midnight Navy** | `#0B1220` | `220 49% 8%` (`--background`, `--cs-navy`) | Main application background |
| **Deep Slate** | `#141F33` | `219 44% 14%` (`--card`, `--popover`, `--cs-slate`) | Surfaces and panels |
| **Elevated Surface** | `#1B2A43` | `218 43% 18%` (`--surface-elevated`, `--cs-elevated`) | Elevated panels & hover surfaces |
| **Secondary Surface** | `#22314B` | `218 38% 21%` (`--secondary`, `--surface-secondary`, `--cs-secondary`) | Secondary controls & fills |
| **Signal Blue** | `#4E79FF` | `225 100% 65%` (`--primary`, `--ring`, `--cs-blue`) | Primary navigation, buttons, active states, selected items, primary chart series |
| **Electric Blue** | `#7695FF` | `226 100% 73%` (`--accent`, `--cs-electric`) | Secondary interactions, hover highlights, selected data, IP/code accents |
| **Threat Red** | `#F05C6C` | `354 83% 65%` (`--destructive`, `--cs-red`) | Critical threats, high-risk alerts, incident severity, destructive actions |
| **Deep Crimson** | `#D84455` | `353 66% 56%` (`--cs-crimson`) | Critical backgrounds and secondary danger emphasis |
| **Ice White** | `#EDF2FA` | `217 57% 95%` (`--foreground`, `--cs-ice`) | Primary readable text |
| **Muted Text** | `#A3ADC0` | `219 19% 70%` (`--muted-foreground`, `--cs-muted`) | Secondary metadata, timestamps, labels |
| **Border** | `#293851` | `217 33% 24%` (`--border`, `--input`, `--cs-border`) | Crisp 1px hairline borders |
| **Success Mint** | `#55C6A1` | `160 50% 55%` (`--success`, `--cs-mint`) | Normal network activity, healthy system indicators, success |
| **Warning Amber** | `#E8B45B` | `38 75% 63%` (`--warning`, `--cs-amber`) | Suspicious events, medium severity, pending approval, demo badges |

---

## 2. Semantic Colour Rules
- **Signal Blue / Electric Blue:** Interactive chrome, active zone indicators, primary CTAs, topology selected rings/active links, primary inbound traffic series.
- **Threat Red / Deep Crimson:** Reserved strictly for high/critical threats, errors, and destructive actions — never decorative.
- **Success Mint:** Reserved for normal traffic, healthy states, resolved incidents, and successful operations.
- **Warning Amber:** Suspicious/medium events, pending approvals, paused states, and `DEMO DATA` provenance badges.
- **Non-Colour Signifiers:** Severity is always paired with text labels and/or distinct icons (`SeverityBadge`, distinct SVG node shapes in `NetworkIntelligenceMap`).

---

## 3. Typography & Accessibility
- **UI Sans:** `Inter, "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif`
- **Telemetry Mono:** `"JetBrains Mono", "Cascadia Code", "Fira Code", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
- **Numerical Alignment:** `.telemetry-num` (`tabular-nums`).
- **Focus Ring:** Global `:focus-visible` uses Signal Blue (`#4E79FF`) with `ring-offset-background` (`#0B1220`).
- **Motion:** Global `@media (prefers-reduced-motion: reduce)` respected.
