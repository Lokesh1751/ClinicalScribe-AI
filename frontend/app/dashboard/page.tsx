"use client";
import Link from "next/link";
import { FileText, CheckCheck, CloudUpload, Timer } from "lucide-react";
import { stage, useNotes } from "@/src/features/clinical-notes/api";
import { Entries, Failure, Title } from "@/src/components/common/workspace";
import { PageSkeleton } from "@/src/components/common/visit-skeletons";
export default function Dashboard() {
  const q = useNotes();
  const notes = q.data ?? [];
  const times = notes.flatMap((n) =>
    typeof n.editTimeMs === "number" ? [n.editTimeMs] : [],
  );
  const stats = [
    ["Clinical notes", notes.length, FileText],
    [
      "Ready to sync",
      notes.filter((n) => stage(n) === "Draft").length,
      CloudUpload,
    ],
    [
      "Review complete",
      notes.filter((n) => ["Signed", "Sign-off reported"].includes(stage(n)))
        .length,
      CheckCheck,
    ],
    [
      "Avg. edit time",
      times.length
        ? (times.reduce((a, b) => a + b, 0) / times.length / 1000).toFixed(1) +
          " s"
        : "—",
      Timer,
    ],
  ] as const;
  return (
    <div className="stack">
      <Title
        title="Dashboard"
        hint="Track synthetic visits from recording to clinician review."
        create
      />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {stats.map(([name, value, Icon]) => (
          <div className="panel" key={name}>
            <Icon className="text-teal-700 mb-4" size={21} />
            <div className="text-3xl font-semibold tabular-nums">
              {q.data ? value : "—"}
            </div>
            <div className="sub mt-1">{name}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-[2fr_1fr] items-start">
        <section className="panel">
          <div className="line mb-5">
            <h2>Recent clinical notes</h2>
            <Link className="link" href="/clinical-notes">
              View all →
            </Link>
          </div>
          {q.isError ? (
            <Failure error={q.error} reload={q.refetch} />
          ) : q.isPending ? (
            <PageSkeleton screen="dashboard" />
          ) : (
            <Entries notes={notes.slice(0, 6)} />
          )}
        </section>
        <section className="panel stack">
          <h2>Visit workflow</h2>
          {[
            "Select a patient and encounter",
            "Upload scripted audio",
            "Check the draft and sync",
            "Review and sign in OpenEMR",
          ].map((step, i) => (
            <div className="flex gap-3 items-center" key={step}>
              <span className="bg-teal-50 text-teal-800 rounded-full px-3 py-1.5 font-semibold">
                {i + 1}
              </span>
              {step}
            </div>
          ))}
          <Link href="/sessions" className="link">
            Resume a session →
          </Link>
        </section>
      </div>
    </div>
  );
}
