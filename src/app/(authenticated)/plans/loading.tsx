export default function Loading() {
  return (
    <div className="yv-page-stack" aria-busy="true" role="status">
      <section className="yv-panel yv-section animate-pulse">
        <div className="yv-section-header">
          <div className="space-y-3">
            <div className="h-3 w-28 rounded-full bg-[rgba(18,18,18,0.08)]" />
            <div className="h-8 w-72 rounded-full bg-[rgba(18,18,18,0.12)]" />
          </div>
          <div className="h-11 w-36 rounded-full bg-[rgba(18,18,18,0.08)]" />
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
          <div className="space-y-4 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4">
            <div className="h-11 w-full rounded-full bg-[rgba(18,18,18,0.08)]" />
            <div className="h-44 w-full rounded-[var(--yv-radius-card)] bg-[rgba(18,18,18,0.06)]" />
            <div className="h-3 w-2/3 rounded-full bg-[rgba(18,18,18,0.08)]" />
          </div>
          <div className="space-y-3 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4">
            <div className="h-5 w-40 rounded-full bg-[rgba(18,18,18,0.12)]" />
            <div className="h-3 w-full rounded-full bg-[rgba(18,18,18,0.08)]" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-10 rounded-full bg-[rgba(18,18,18,0.08)]" />
              <div className="h-10 rounded-full bg-[rgba(18,18,18,0.08)]" />
              <div className="h-10 rounded-full bg-[rgba(18,18,18,0.08)]" />
              <div className="h-10 rounded-full bg-[rgba(18,18,18,0.08)]" />
            </div>
          </div>
        </div>
      </section>

      <section className="yv-panel yv-section animate-pulse">
        <div className="mb-4 flex items-center justify-between">
          <div className="h-6 w-48 rounded-full bg-[rgba(18,18,18,0.12)]" />
          <div className="h-5 w-28 rounded-full bg-[rgba(18,18,18,0.08)]" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <div
              key={index}
              className="space-y-2 rounded-[var(--yv-radius-card)] border border-border bg-cream p-4"
            >
              <div className="h-4 w-20 rounded-full bg-[rgba(18,18,18,0.08)]" />
              <div className="h-4 w-5/6 rounded-full bg-[rgba(18,18,18,0.12)]" />
              <div className="h-3 w-full rounded-full bg-[rgba(18,18,18,0.08)]" />
              <div className="h-3 w-4/5 rounded-full bg-[rgba(18,18,18,0.06)]" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
