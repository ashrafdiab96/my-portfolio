# Portfolio V2: baseline

State of the site at commit `deb358c` (27 December 2026), recorded before any V2 change.

| Check | Result at baseline |
| --- | --- |
| `pnpm install --frozen-lockfile` | Passed |
| `tsc --noEmit` | Passed. `ignoreBuildErrors` was on, but was hiding nothing |
| `pnpm lint` | Failed. The script existed; ESLint was never installed |
| `pnpm build` | Passed, skipping type validation |
| Automated tests, CI workflows | None |
| `pnpm audit` | 111 findings: 7 critical, 41 high, 55 moderate, 8 low |

Lighthouse 13, mobile, local production build, 3 runs of `/`: performance 99–100,
accessibility 100, best practices 96, SEO 100, LCP 0.76–0.77 s, CLS 0,
total blocking time 42–106 ms, 284 KB transferred.

## Confirmed defects

| Defect | Root cause |
| --- | --- |
| Most sections blank without JavaScript | `Reveal` rendered `opacity: 0` and waited for an IntersectionObserver |
| Statistics read "0" without JavaScript | `CountUp` started from state `0` |
| Two animation loops ran forever | `Cursor` and `Work` re-queued `requestAnimationFrame` unconditionally |
| 404 on every project hover | All 11 `/work/*.png` previews were referenced but never committed |
| Project previews unavailable to touch and keyboard users | Shown on mouse hover only |
| Endless marquee and pulse with no pause control | Infinite CSS animations (WCAG 2.2.2) |
| Dead project link | `fd-eng.net` no longer resolves in DNS |
| Most audit findings | `shadcn` was a runtime dependency for one unused CSS import |
