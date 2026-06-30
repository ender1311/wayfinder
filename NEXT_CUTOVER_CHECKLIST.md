# Wayfinder Next Cutover Checklist

This checklist tracks the staged migration from SvelteKit (`wayfinder`) to Next.js (`wayfinder-next`).

## Stage 1: Staged Copy

- [x] Copied Next app into `next-app/` (excluding `.git`, `.next`, and `node_modules`).
- [x] Verified staged app compiles with `bun run build`.
- [x] Added missing endpoint parity route: `src/app/api/admin/notifications/send/route.ts`.

## Key Route Parity

- [x] Page parity: `/`, `/plans`, `/prayer-builder`, `/admin/get-token`, `/admin/notifications`, `/api-docs`, `/login`.
- [x] API parity: all legacy `src/routes/api/**/+server.ts` routes represented as `src/app/api/**/route.ts`.
- [x] Notification routes now include:
  - `src/app/api/admin/notifications/route.ts`
  - `src/app/api/admin/notifications/test/route.ts`
  - `src/app/api/admin/notifications/send/route.ts`

## Migration Fixes Applied

- [x] Re-enabled bulk notifications button in `src/app/(authenticated)/admin/notifications/page.tsx`.
- [x] Added bulk send implementation using Teams cards + webhook fan-out.
- [x] Restored rate-limit auth parity in `src/proxy.ts` (API key, Firebase-like bearer token, or auth cookie treated as authenticated tier).
- [x] Applied hybrid cleanup of technical identifiers (`wayfinder` -> `wayfinder-next`) for Branch channel/tags and package metadata.

## Intentional Deviations / Notes

- UI brand text remains **Wayfinder** by design.
- `firebase.json` now exists only to point Firebase CLI at `firestore.rules` while the app itself deploys to Vercel.
- Repo-wide `bun run lint` currently fails due pre-existing, unrelated lint errors in legacy/migrated files outside cutover changes.

## Stage 2: Root Flip

- [ ] Archive legacy root into `legacy-svelte/`.
- [x] Remove redundant `next-app/` staging copy after root promotion.
- [ ] Re-run build and targeted lint checks from root.
- [ ] Validate key routes and admin notifications flow end-to-end.
