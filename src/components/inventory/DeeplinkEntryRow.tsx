'use client';

import { useTranslations } from 'next-intl';
import type { DeeplinkEntry } from '@/lib/data/deeplink-inventory-data';

interface DeeplinkEntryRowProps {
  entry: DeeplinkEntry;
  isSelected: boolean;
  onSelect: () => void;
}

function VerificationDot({ status }: { status: DeeplinkEntry['verification'] }) {
  const classes: Record<DeeplinkEntry['verification'], string> = {
    Working: 'bg-[var(--color-green-30)]',
    'Not Verified': 'bg-[var(--color-orange-30)]',
    Broken: 'bg-[var(--color-orange-40)]',
  };
  return (
    <span
      title={status}
      className={`mt-[3px] h-2.5 w-2.5 flex-shrink-0 rounded-full ${classes[status]}`}
    />
  );
}


// Maps normalized source keys to catalog lookup keys within sourceLabels.*
const SOURCE_KEY_MAP: Record<string, string> = {
  Push: 'push',
  'In-App': 'inApp',
  Email: 'email',
  Social: 'social',
  Blog: 'blog',
};

function normalizeSource(s: string): string {
  if (s.includes('Push')) return 'Push';
  if (s.toLowerCase().includes('in-app') || s.toLowerCase().includes('in app')) return 'In-App';
  if (s.includes('Email')) return 'Email';
  if (s.includes('Social')) return 'Social';
  if (s.includes('Blog')) return 'Blog';
  return s;
}

export default function DeeplinkEntryRow({ entry, isSelected, onSelect }: DeeplinkEntryRowProps) {
  const t = useTranslations('inventory');
  const uniqueSources = [...new Set(entry.sources.map(normalizeSource))];

  // Derive the catalog key for this entry's label/description/warning
  const entryLabelKey = `entries.${entry.id}.label` as Parameters<typeof t>[0];
  const entryDescKey = `entries.${entry.id}.description` as Parameters<typeof t>[0];
  const entryWarningKey = `entries.${entry.id}.warning` as Parameters<typeof t>[0];

  const localizedLabel = t.has(entryLabelKey) ? t(entryLabelKey) : entry.label;
  const localizedDesc = t.has(entryDescKey) ? t(entryDescKey) : entry.description;
  const localizedWarning = entry.warning
    ? (t.has(entryWarningKey) ? t(entryWarningKey) : entry.warning)
    : undefined;

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-start gap-3 rounded-2xl px-4 py-3 text-start transition-all ${
        isSelected
          ? 'bg-charcoal/5 ring-1 ring-charcoal/20'
          : 'hover:bg-[rgba(18,18,18,0.03)]'
      }`}
    >
      <VerificationDot status={entry.verification} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-sm font-semibold text-charcoal">{localizedLabel}</span>
          {entry.isReferenceOnly && (
            <span className="rounded-full bg-[--color-purple-10] px-2 py-0.5 text-[10px] font-semibold text-[--color-purple-30] ring-1 ring-[--color-purple-30]/30">
              {t('referenceBadge')}
            </span>
          )}
          {localizedWarning && (
            <span title={localizedWarning} aria-label={t('warningAriaLabel')} className="text-sm leading-none">
              ⚠️
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted">{localizedDesc}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1">
          {uniqueSources.map((src) => (
            <span
              key={src}
              className="rounded-full bg-[rgba(18,18,18,0.05)] px-2 py-0.5 text-[10px] text-muted"
            >
              {SOURCE_KEY_MAP[src] ? t(`sourceLabels.${SOURCE_KEY_MAP[src]}` as Parameters<typeof t>[0]) : src}
            </span>
          ))}
        </div>
      </div>
    </button>
  );
}
