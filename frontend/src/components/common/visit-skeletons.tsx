import { Skeleton } from "@/components/ui/skeleton";

function Bar({ className }: { className: string }) {
  return (
    <Skeleton
      aria-hidden="true"
      className={"bg-slate-200 motion-reduce:animate-none " + className}
    />
  );
}

export function Rows({
  kind,
  count = 5,
}: {
  kind: "notes" | "sessions";
  count?: number;
}) {
  return (
    <div role="status" className="divide-y">
      <span className="sr-only">Loading {kind}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex items-center gap-4 py-4">
          <div className="min-w-0 flex-1 space-y-2">
            <Bar className={i % 2 ? "h-4 w-1/2" : "h-4 w-2/3"} />
            <Bar
              className={kind === "sessions" ? "h-3 w-11/12" : "h-3 w-3/4"}
            />
          </div>
          <Bar className="h-6 w-1/4 max-w-28 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function Recording() {
  return (
    <section role="status" className="panel stack max-w-3xl">
      <span className="sr-only">Checking session</span>
      <Bar className="h-6 w-1/2" />
      <Bar className="h-44 rounded-xl" />
      <Bar className="h-4 w-4/5" />
      <Bar className="h-9" />
      <Bar className="h-4 w-2/3" />
    </section>
  );
}

export function Generating() {
  return (
    <div className="stack">
      <div className="panel flex items-center gap-3" role="status">
        <span
          aria-hidden="true"
          className="size-5 shrink-0 rounded-full border-2 border-teal-700 border-t-transparent motion-safe:animate-spin"
        />
        Processing the recording and preparing the SOAP draft…
      </div>
      <div className="grid gap-5 lg:grid-cols-2 items-start" aria-hidden="true">
        {[4, 6].map((count) => (
          <section key={count} className="panel flex h-[600px] flex-col gap-5">
            <h2 className="shrink-0">
              {count === 4 ? "SOAP note" : "Visit transcript"}
            </h2>
            <div className="min-h-0 flex-1 overflow-hidden space-y-5 pr-3">
              {Array.from({ length: count }, (_, i) => (
                <div
                  key={i}
                  className={
                    count === 4 ? "space-y-3 border-t pt-4" : "space-y-3"
                  }
                >
                  <Bar className="h-4 w-28" />
                  <Bar className="h-4 w-full" />
                  {count === 4 && <Bar className="h-4 w-11/12" />}
                  <Bar className={i % 2 ? "h-4 w-2/3" : "h-4 w-1/2"} />
                </div>
              ))}
            </div>
            <div className="shrink-0 border-t pt-3">
              <Bar className="h-4 w-36" />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function PageSkeleton({
  screen,
}: {
  screen: "dashboard" | "sessions" | "recording";
}) {
  return (
    <div className="stack">
      <div className="line">
        <div className="w-2/3 space-y-3">
          <Bar className="h-8 w-2/3 max-w-52" />
          <Bar className="h-4 w-full max-w-md" />
        </div>
        {screen !== "recording" && <Bar className="h-10 w-1/4 max-w-36" />}
      </div>
      {screen === "dashboard" ? (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="panel space-y-3">
                <Bar className="size-5" />
                <Bar className="h-9 w-1/2" />
                <Bar className="h-4 w-3/4" />
              </div>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-[2fr_1fr] items-start">
            <section className="panel">
              <Bar className="h-6 w-1/2 mb-5" />
              <Rows kind="notes" count={6} />
            </section>
            <section className="panel stack">
              <Bar className="h-6 w-1/2" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-3 items-center">
                  <Bar className="size-8 rounded-full" />
                  <Bar className="w-3/4 h-4" />
                </div>
              ))}
              <Bar className="h-4 w-1/2" />
            </section>
          </div>
        </>
      ) : screen === "sessions" ? (
        <section className="panel stack">
          <div className="line">
            <Bar className="h-6 w-1/2" />
            <Bar className="h-5 w-20" />
          </div>
          <Rows kind="sessions" />
        </section>
      ) : (
        <Recording />
      )}
    </div>
  );
}
