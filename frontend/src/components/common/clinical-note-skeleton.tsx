import { Skeleton } from "@/components/ui/skeleton";

export function ClinicalNoteSkeleton() {
  return (
    <div className="stack" role="status">
      <span className="sr-only">Loading clinical note...</span>

      <Skeleton className="h-5 w-32" />

      <div className="space-y-3">
        <Skeleton className="h-9 w-60" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>

      <div className="panel stack">
        <div className="line">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-5 w-20" />
        </div>

        <Skeleton className="h-4 w-2/3" />

        <div className="line">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-10 w-44 rounded-lg" />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <section className="panel flex h-[600px] flex-col gap-5">
          <div className="line shrink-0">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-5 w-32" />
          </div>

          <div className="min-h-0 flex-1 overflow-hidden space-y-5 pr-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="border-t pt-4 space-y-3"
              >
                <Skeleton className="h-5 w-28" />

                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-11/12" />
                  <Skeleton
                    className={
                      index % 2 === 0
                        ? "h-4 w-3/4"
                        : "h-4 w-1/2"
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="shrink-0 border-t pt-3">
            <Skeleton className="h-4 w-36" />
          </div>
        </section>

        <section className="panel flex h-[600px] flex-col gap-5">
          <Skeleton className="h-6 w-36 shrink-0" />

          <div className="min-h-0 flex-1 overflow-hidden space-y-5 pr-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-3">
                <Skeleton className="h-3.5 w-32" />

                <div className="space-y-2">
                  <Skeleton className="h-4 w-full" />

                  <Skeleton
                    className={
                      index % 2 === 0
                        ? "h-4 w-2/3"
                        : "h-4 w-5/6"
                    }
                  />

                  {index % 2 !== 0 && (
                    <Skeleton className="h-4 w-1/2" />
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="shrink-0 border-t pt-3">
            <Skeleton className="h-4 w-40" />
          </div>
        </section>
      </div>
    </div>
  );
}