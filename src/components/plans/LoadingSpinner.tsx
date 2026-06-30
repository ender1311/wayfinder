'use client';

interface LoadingSpinnerProps {
  message?: string;
}

export default function LoadingSpinner({ message = 'Loading' }: LoadingSpinnerProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-8">
      <div
        className="h-8 w-8 animate-spin rounded-full border-4 border-[rgba(18,18,18,0.12)] border-t-charcoal"
      ></div>
      <p className="yv-dots text-sm text-muted">{message}</p>
    </div>
  );
}
