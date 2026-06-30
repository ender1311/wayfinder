# Wayfinder

Wayfinder is a Next.js 16 app for generating QR codes and deep links for YouVersion content.

## Runtime and package managers

- Local Node target: `24` via `.nvmrc`
- Root app package manager: Bun (`bun.lock`)
- Secondary lockfile: npm (`package-lock.json`) for npm-based CI and compatibility checks

This repo is Bun-first for local development on the root app, while keeping an npm lockfile for CI and npm parity.

## Getting Started

Install dependencies and start the app with Bun:

```bash
bun install --frozen-lockfile
bun run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Common commands

```bash
bun run dev
bun run lint
bun run typecheck
bun run build
bun run check
```

## Dependency workflow

When you change root dependencies:

1. Update them with Bun.
2. Refresh the root npm lockfile so npm-based CI stays in sync.

```bash
bun install
npm install --package-lock-only
```
