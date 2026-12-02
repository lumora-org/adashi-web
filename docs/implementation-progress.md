# Adashi Web Implementation Progress

## Status
- [x] Read all 15 project documentation files (`docs/writing-block*.md`) and the adashi-api repo docs/contracts.
- [x] Scaffolded Next.js 16 + TypeScript + Tailwind v4 + TanStack Query + RHF/Zod app.
- [x] Added PWA manifest, service worker, security headers, cookie/session-based middleware protection.
- [x] Implemented mock API layer (`src/lib/mock/*`) mirroring documented contracts for demo end-to-end workflows.
- [x] Public website: landing, about, how-it-works, features, pricing, FAQ, contact, privacy, terms.
- [x] Auth: register, login, forgot/reset password, profile, demo accounts.
- [x] App: dashboard, groups, group creation wizard, group detail tabs (overview, members, contributions, cycles, target, payouts, rounds, withdrawals, reports).
- [x] Member flows: report contribution, confirm payout receipt, dispute payout, request withdrawal, view receipts.
- [x] Organiser flows: invite members, verify/reject contributions, generate cycles, mark payout sent, organiser 48h override with reason, approve distribution, approve/reject withdrawals, record refunds, round completion checks.
- [x] Admin portal: login/guard, overview, users, groups, rounds, billing purchases/plans/entitlements, financial oversight, disputes, administrators, reports, audit logs, settings.
- [x] Build passes: `npm run lint`, `npm run typecheck`, `npm run build`.

## Key Decisions
- **Mock-first demo mode**: app is fully functional without a running backend; `NEXT_PUBLIC_API_MODE=live` switches to real API.
- **No fund custody**: UI consistently states Adashi records activity and does not hold group funds.
- **Server authority**: confirmation/override eligibility uses server status endpoints; financial totals come from API responses.
- **Currency**: NGN, `NUMERIC`-style string handling in utils with minor-unit arithmetic.

## Known Gaps / Next
- Connect to real adashi-api once backend endpoints are complete; align any path/field drift.
- Add automated tests (Vitest/Playwright) for 48-hour payout override, entitlement one-time use, and distribution equality.
- Add richer PWA offline UX and real PDF receipt generation via backend/storage.
- Add admin notification/announcement and bootstrap flows as backend supports them.
