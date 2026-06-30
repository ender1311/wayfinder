'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

interface InfoTooltipProps {
  content: string;
  ariaLabel?: string;
}

export function InfoTooltip({ content, ariaLabel }: InfoTooltipProps) {
  const tCommon = useTranslations('common');
  const [open, setOpen] = useState(false);
  const id = useId();
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    function onPointer(e: PointerEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <span ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        aria-label={ariaLabel ?? tCommon('moreInfo')}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-cream text-[9px] font-bold leading-none text-muted transition hover:border-charcoal/30 hover:bg-[rgba(18,18,18,0.06)] hover:text-charcoal"
      >
        i
      </button>
      {open && (
        <div
          id={id}
          role="tooltip"
          className="yv-scale-in absolute bottom-full end-0 z-50 mb-2 w-72 origin-bottom-right rounded-[var(--yv-radius-standard)] border border-border bg-white p-4 text-sm leading-6 text-charcoal shadow-[0_4px_24px_rgba(18,18,18,0.10)]"
        >
          <span className="absolute -bottom-[5px] end-3 h-[10px] w-[10px] rotate-45 border-b border-e border-border bg-white" />
          {content}
        </div>
      )}
    </span>
  );
}
