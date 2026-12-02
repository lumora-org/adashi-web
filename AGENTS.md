# Agent Notes

## Commands
- `npm run dev` - start dev server
- `npm run build` - production build
- `npm run lint` - ESLint
- `npm run typecheck` - TypeScript typecheck
- `npm test` - Vitest

## Architecture
- Next.js 16 App Router, TypeScript, Tailwind v4, TanStack Query, React Hook Form, Zod.
- `NEXT_PUBLIC_API_MODE=mock` (default) uses a localStorage-backed mock API in `src/lib/mock/*` implementing documented Adashi contracts. Set `NEXT_PUBLIC_API_MODE=live` and `NEXT_PUBLIC_API_URL` for a real backend.
- Mock demo accounts: `amina@example.com` / `Password123!`, `musa@example.com` / `Password123!`, `admin@adashi.com` / `Admin123!`.
