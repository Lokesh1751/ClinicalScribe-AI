"use client";
import { useState } from "react";
import { stage, useNotes } from "@/src/features/clinical-notes/api";
import { Entries, Failure, Title } from "@/src/components/common/workspace";
import { ClinicalNoteSkeleton } from "@/src/components/common/clinical-note-skeleton";
export default function Notes() {
  const q = useNotes();
  const [filter, set] = useState("");
  const [search, find] = useState("");
  const rows = q.data ?? [];
  return (
    <div className="stack">
      <Title
        title="Clinical notes"
        hint="Open a SOAP note to check its transcript and review progress."
        create
      />
      <section className="panel stack">
        <div className="line">
          <input
            aria-label="Search notes"
            className="field flex-1"
            placeholder="Note, session or EHR document ID"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <select
            aria-label="Status"
            className="field"
            value={filter}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">All statuses</option>
            {Array.from(new Set(rows.map(stage))).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button className="link" onClick={() => q.refetch()}>
            Refresh
          </button>
        </div>
        {q.isError ? (
          <Failure error={q.error} reload={q.refetch} />
        ) : q.isPending ? (
          <ClinicalNoteSkeleton/>
        ) : (
          <Entries
            notes={rows.filter(
              (n) =>
                (!filter || filter === stage(n)) &&
                [n.id, n.transcription?.sessionId, n.ehrDocumentId]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.toLowerCase().trim()),
            )}
          />
        )}
      </section>
    </div>
  );
}
