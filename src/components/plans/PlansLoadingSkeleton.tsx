import { Skeleton } from '@/components/ui/Skeleton';

export function CollectionsSectionSkeleton() {
  return (
    <section className="yv-panel yv-section yv-rise-in" aria-busy="true" role="status">
      <div className="mb-5 flex items-center justify-between gap-3">
        <Skeleton className="h-6 w-52 rounded-full" />
        <Skeleton className="h-4 w-24 rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }).map((_, index) => (
          <div
            key={index}
            className="space-y-2 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
          >
            <Skeleton className="h-4 w-5/6 rounded-full" />
            <Skeleton className="h-3 w-2/3 rounded-full" />
            <Skeleton className="h-3 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function PlansSectionSkeleton() {
  return (
    <section className="yv-panel yv-section yv-rise-in" aria-busy="true" role="status">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-44 rounded-full" />
          <Skeleton className="h-4 w-72 rounded-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-20 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </div>
      <div className="space-y-5">
        {Array.from({ length: 2 }).map((_, languageIndex) => (
          <div key={languageIndex} className="space-y-3">
            <Skeleton className="h-5 w-36 rounded-full" />
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((__, cardIndex) => (
                <div
                  key={`${languageIndex}-${cardIndex}`}
                  className="space-y-2 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
                >
                  <div className="flex gap-2">
                    <Skeleton className="h-6 w-16 rounded-full" />
                    <Skeleton className="h-6 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-5/6 rounded-full" />
                  <Skeleton className="h-3 w-full rounded-full" />
                  <Skeleton className="h-3 w-4/5 rounded-full" />
                  <Skeleton className="h-3 w-24 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
