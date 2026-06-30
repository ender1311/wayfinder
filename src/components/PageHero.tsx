import type { ReactNode } from 'react';

interface PageHeroProps {
  eyebrow: string;
  title: string;
  description?: string;
  children?: ReactNode;
}

/**
 * Brand hero band — the single bold red moment per page. Color elsewhere stays
 * restrained (neutral eyebrows, a thin accent stripe) so the red doesn't pile up.
 */
export function PageHero({ eyebrow, title, description, children }: PageHeroProps) {
  return (
    <div className="relative overflow-hidden rounded-[var(--yv-radius-container)] bg-gradient-to-br from-[#ff3d4d] via-[#fb4a52] to-[#f8a86b] px-8 py-10 text-white shadow-sm">
      {/* Decorative blur blob — physical -right-16 is intentional; mirroring would look wrong. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full bg-white/15 blur-2xl"
      />
      <div className="relative">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/80">
          {eyebrow}
        </p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description && (
          <p className="mt-3 max-w-2xl text-base text-white/90">{description}</p>
        )}
        {children}
      </div>
    </div>
  );
}
