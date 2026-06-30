'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { AuthUser } from '@/lib/auth-user';
import { signOutUser } from '@/providers/AuthProvider';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeToggle } from '@/components/ThemeToggle';

const navItems = [
  { href: '/', key: 'deeplinks' },
  { href: '/plans', key: 'planCollections' },
  { href: '/tutorials', key: 'tutorials' },
] as const;

const apiDocsItem = { href: '/api-docs', key: 'apiDocs' } as const;

const linkGeneratorSubItems = [
  { href: '/', key: 'deeplinkBuilder', icon: '⟶' },
  { href: '/prayer-builder', key: 'prayerBuilder', icon: '✦' },
  { href: '/audio-bible', key: 'audioBible', icon: '♪' },
  { href: '/inventory', key: 'deeplinkInventory', icon: '≡' },
  { href: '/custom-qr', key: 'customQr', icon: '◎' },
] as const;

const linkGeneratorRoutes = new Set(['/', '/prayer-builder', '/audio-bible', '/inventory', '/custom-qr']);

function getInitials(name?: string | null, email?: string | null) {
  const source = name?.trim() || email?.split('@')[0] || 'W';
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return parts
    .slice(0, 2)
    .map((part) => part.slice(0, 1).toUpperCase())
    .join('');
}

interface NavigationProps {
  user: AuthUser;
}

export default function Navigation({ user }: NavigationProps) {
  const t = useTranslations('nav');
  const currentPath = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  // While the drawer is open: lock body scroll, close on Escape, and move focus
  // into the panel (restoring it to the toggle on close).
  useEffect(() => {
    if (!menuOpen) return;

    const toggle = toggleRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);

    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      toggle?.focus();
    };
  }, [menuOpen]);

  // Close account menu on Escape or click outside.
  useEffect(() => {
    if (!accountOpen) return;

    const button = accountButtonRef.current;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountOpen(false);
        button?.focus();
      }
    };
    const onClickOutside = (event: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target as Node) &&
        !accountButtonRef.current?.contains(event.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [accountOpen]);

  const accountInitials = useMemo(
    () => getInitials(user?.displayName, user?.email),
    [user?.displayName, user?.email]
  );

  const displayName = user?.displayName || t('fallbackUser');
  const email = user?.email || '';

  const isLinkGeneratorSection = linkGeneratorRoutes.has(currentPath);

  return (
    <>
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 dark:bg-[#18181b]/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
        {/* Logo + primary nav */}
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-3 rounded-[var(--yv-radius-standard)] border border-border bg-cream px-2.5 py-2 transition hover:bg-[rgba(18,18,18,0.03)]"
          >
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-ink text-sm font-semibold text-on-ink">
              W
            </div>
            <div className="min-w-0 pe-1">
              <p className="truncate text-xs font-semibold uppercase tracking-[0.24em] text-muted">
                {t('tagline')}
              </p>
              <p className="truncate text-base font-semibold tracking-[-0.03em] text-charcoal">
                Wayfinder
              </p>
            </div>
          </Link>

          <div className="hidden min-[980px]:flex items-center gap-2">
            {[...navItems, apiDocsItem].map((item) => {
              const active = item.href === '/' ? isLinkGeneratorSection : currentPath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`yv-tab ${active ? 'yv-tab-active' : ''}`}
                >
                  {t(item.key)}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Desktop: global controls + compact account avatar */}
        <div className="hidden items-center gap-2 min-[980px]:flex">
          <LanguageSwitcher />
          <ThemeToggle />

          {/* Compact avatar button that opens account dropdown */}
          <div className="relative">
            <button
              ref={accountButtonRef}
              type="button"
              aria-label={t('account')}
              aria-expanded={accountOpen}
              aria-haspopup="true"
              onClick={() => setAccountOpen((open) => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-ink text-sm font-semibold text-on-ink transition hover:opacity-90"
            >
              {accountInitials}
            </button>

            {accountOpen && (
              <div
                ref={accountMenuRef}
                role="menu"
                className="absolute end-0 top-full mt-2 w-56 rounded-[var(--yv-radius-card)] border border-border bg-[var(--yv-surface-card)] shadow-lg"
              >
                <div className="border-b border-border px-4 py-3">
                  <p className="truncate text-sm font-semibold text-charcoal">{displayName}</p>
                  <p className="truncate text-xs text-muted">{email}</p>
                </div>
                {user && (
                  <div className="p-2">
                    <button
                      type="button"
                      role="menuitem"
                      className="w-full rounded-[var(--yv-radius-standard)] px-3 py-2 text-start text-sm text-charcoal transition hover:bg-[rgba(18,18,18,0.04)]"
                      onClick={() => signOutUser()}
                    >
                      {t('logout')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile hamburger — visible below 980px */}
        <button
          ref={toggleRef}
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-[var(--yv-radius-standard)] border border-border bg-cream text-charcoal transition hover:bg-[rgba(18,18,18,0.03)] min-[980px]:hidden"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={t('openMenu')}
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            {menuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18 18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {isLinkGeneratorSection && (
        <div className="hidden border-t border-border bg-white dark:bg-[#18181b] px-4 sm:px-6 min-[980px]:block">
          <div className="mx-auto flex w-full max-w-[1200px] items-center gap-1 overflow-x-auto py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="me-2 hidden text-[10px] font-semibold uppercase tracking-[0.2em] text-muted sm:block">
              {t('sectionDeeplinks')}
            </span>
            <div className="me-2 hidden h-3 w-px bg-border sm:block" />
            {linkGeneratorSubItems.map((sub) => {
              const active = currentPath === sub.href;
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-normal transition-all ${
                    active
                      ? 'border border-ink bg-ink text-on-ink'
                      : 'border border-transparent text-muted hover:border-border hover:bg-[rgba(18,18,18,0.03)] hover:text-charcoal'
                  }`}
                >
                  <span className="text-[10px]">{sub.icon}</span>
                  {t(sub.key)}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>

      <div className="min-[980px]:hidden">
        <div
          data-testid="nav-drawer-scrim"
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className={`fixed inset-0 z-40 bg-charcoal/40 transition-opacity duration-200 ${
            menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        />

        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('mainNav')}
          aria-hidden={!menuOpen}
          inert={!menuOpen}
          className={`fixed end-0 top-0 z-50 flex h-full w-[min(20rem,85vw)] flex-col bg-white dark:bg-[#1f1f23] shadow-2xl transition-transform duration-300 ease-out ${
            menuOpen ? 'translate-x-0' : 'translate-x-full rtl:-translate-x-full'
          }`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-ink text-sm font-semibold text-on-ink">
                W
              </div>
              <p className="text-base font-semibold tracking-[-0.03em] text-charcoal">
                Wayfinder
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-[var(--yv-radius-standard)] border border-border bg-cream text-charcoal transition hover:bg-[rgba(18,18,18,0.03)]"
              onClick={() => setMenuOpen(false)}
              aria-label={t('closeMenu')}
            >
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <nav className="flex-1 overflow-y-auto px-3 py-4">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
              {t('sectionDeeplinks')}
            </p>
            <div className="flex flex-col gap-1">
              {linkGeneratorSubItems.map((sub) => {
                const active = currentPath === sub.href;
                return (
                  <Link
                    key={sub.href}
                    href={sub.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-[var(--yv-radius-standard)] px-3 py-3 text-sm font-normal transition ${
                      active
                        ? 'bg-ink text-on-ink'
                        : 'text-charcoal hover:bg-[rgba(18,18,18,0.04)]'
                    }`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center text-xs">{sub.icon}</span>
                    {t(sub.key)}
                  </Link>
                );
              })}
            </div>

            <div className="my-4 h-px bg-border" />

            <div className="flex flex-col gap-1">
              {[
                { href: navItems[1].href, key: navItems[1].key },
                { href: navItems[2].href, key: navItems[2].key },
                { href: apiDocsItem.href, key: apiDocsItem.key },
              ].map(
                (item) => {
                  const active = currentPath === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`rounded-[var(--yv-radius-standard)] px-3 py-3 text-sm font-normal transition ${
                        active
                          ? 'bg-ink text-on-ink'
                          : 'text-charcoal hover:bg-[rgba(18,18,18,0.04)]'
                      }`}
                    >
                      {t(item.key)}
                    </Link>
                  );
                },
              )}
            </div>
          </nav>

          {/* Mobile footer: account info + global controls */}
          <div className="border-t border-border px-4 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-ink text-sm font-semibold text-on-ink">
                  {accountInitials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-charcoal">{displayName}</p>
                  <p className="truncate text-xs text-muted">{email}</p>
                </div>
              </div>
              {user && (
                <button
                  type="button"
                  className="shrink-0 rounded-[var(--yv-radius-standard)] px-3 py-2 text-sm font-normal text-charcoal underline underline-offset-4"
                  onClick={() => signOutUser()}
                >
                  {t('logout')}
                </button>
              )}
            </div>

            {/* Language + Theme controls for mobile users */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <LanguageSwitcher />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
