import type { ReactNode } from 'react';

interface StepSectionProps {
  step: number;
  title: string;
  hint?: string;
  actions?: ReactNode;
  active?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}

export default function StepSection({
  step,
  title,
  hint,
  actions,
  active = false,
  id,
  className = '',
  children,
}: StepSectionProps) {
  return (
    <section id={id} className={`yv-panel-accent yv-section scroll-mt-24 ${className}`}>
      <div className="yv-section-header">
        <div className="flex items-center gap-3">
          <span className={`yv-step-badge ${active ? 'yv-step-badge-active' : ''}`} aria-hidden="true">
            {step}
          </span>
          <div>
            <h3 className="text-xl font-semibold tracking-[-0.03em] text-charcoal">{title}</h3>
            {hint && <p className="yv-subtle mt-0.5">{hint}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
      {children}
    </section>
  );
}
