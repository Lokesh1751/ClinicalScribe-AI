"use client";
import Link from "next/link";
import { useSessions, useNotes } from "@/src/features/clinical-notes/api";
import { Title, Failure } from "@/src/components/common/workspace";
import { PageSkeleton } from "@/src/components/common/visit-skeletons";
export default function Sessions() {
  const q = useSessions(),
    notes = useNotes();
  return (
    <div className="stack">
      <Title
        title="Sessions"
        hint="Resume an upload or open a documented visit."
        create
      />
      <section className="panel stack">
        <div className="line">
          <h2>Documentation history</h2>
          <button
            className="link"
            onClick={() => {
              q.refetch();
              notes.refetch();
            }}
          >
            Refresh
          </button>
        </div>
        {q.isError && (
          <>
            <Failure error={q.error} reload={q.refetch} />
            <p>Showing only visits linked to available notes.</p>
          </>
        )}
        {q.isPending ? (
         <PageSkeleton screen="sessions" />
        ) : q.data?.length ? (
          <div>
            {q.data.map((s) => (
              <Link className="entry" key={s.id} href={"/sessions/" + s.id}>
                <div>
                  <strong>Session {s.id.slice(0, 8)}</strong>
                  <p className="sub">
                    Encounter {s.ehrEncounterId}{" "}
                    {s.createdAt &&
                      " · " + new Date(s.createdAt).toLocaleString()}
                  </p>
                </div>
                <span className="link">{s.status} →</span>
              </Link>
            ))}
          </div>
        ) : notes.isPending ? (
          "Loading…"
        ) : notes.isError ? (
          <Failure error={notes.error} reload={notes.refetch} />
        ) : notes.data.length ? (
          notes.data.map((n) => (
            <Link className="link" key={n.id} href={"/clinical-notes/" + n.id}>
              Session {n.transcription.sessionId} →
            </Link>
          ))
        ) : (
          "No visits yet. Start a new session above."
        )}
      </section>
    </div>
  );
}
