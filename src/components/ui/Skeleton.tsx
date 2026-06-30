export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`yv-skeleton ${className}`} aria-hidden="true" />;
}
