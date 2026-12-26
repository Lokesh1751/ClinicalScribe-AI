"use client";
import { useState } from "react";
import {
  sections,
  useNotes,
  type Soap,
} from "@/src/features/clinical-notes/api";
import { Title, Failure } from "@/src/components/common/workspace";

type Reference = Soap & { noteId: string };
function parse(text: string): Reference[] {
  const rows = JSON.parse(text);
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.some(
      (r) =>
        !r ||
        typeof r.noteId !== "string" ||
        !r.noteId.trim() ||
        sections.some((k) => typeof r[k] !== "string"),
    ) ||
    new Set(rows.map((r) => r.noteId)).size !== rows.length
  )
    throw Error();
  return rows;
}
function normalize(text: string) {
  return text.trim().replace(/\s+/g, " ");
}
export default function Metrics() {
  const q = useNotes();
  const [refs, set] = useState<Reference[]>([]);
  const [error, fail] = useState(false);
  if (q.isPending) return <p>Loading metrics…</p>;
  if (q.isError) return <Failure error={q.error} reload={q.refetch} />;
  const notes = q.data;
  const edits = notes.flatMap((n) =>
    n.editTimeMs != null ? [n.editTimeMs] : [],
  );
  const avg = (times: number[]) =>
    times.length
      ? (times.reduce((a, b) => a + b, 0) / times.length / 1000).toFixed(2) +
        " s"
      : "—";
  const matches = refs.flatMap((r) => {
    const n = notes.find((n) => n.id === r.noteId);
    if (!n) return [];
    const missed = sections.filter(
      (k) =>
        typeof n.originalNote?.[k] !== "string" ||
        normalize(n.originalNote[k]) !== normalize(r[k]),
    );
    return [{ id: n.id, missed }];
  });
  const score = matches.reduce((sum, m) => sum + 4 - m.missed.length, 0);
  return (
    <div className="stack">
      <Title
        title="Metrics"
        hint="Averages across available notes. Missing times are excluded."
      />
      <div className="grid sm:grid-cols-3 gap-4">
        {[
          ["Clinician edit time", edits],
          [
            "Transcription",
            notes
              .map((n) => n.transcription?.processingTimeMs)
              .filter(Number.isFinite),
          ],
          [
            "Note generation",
            notes.map((n) => n.processingTimeMs).filter(Number.isFinite),
          ],
        ].map(([label, times]) => (
          <section key={String(label)} className="panel">
            <p className="sub">{String(label)}</p>
            <h2 className="my-2">{avg(times as number[])}</h2>
            <p className="sub">{times.length} samples</p>
          </section>
        ))}
      </div>
      <section className="panel stack">
        <h2>SOAP section exact match</h2>
        <p className="sub">
          Compare original drafts with independent reference notes. Each section
          counts equally. Only whitespace is normalized. Different wording may
          express the same clinical facts. Clinical accuracy requires clinician
          assessment.
        </p>
        <label>
          Reference set (.json)
          <input
            className="field block mt-2"
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              fail(false);
              set([]);
              if (file)
                try {
                  set(parse(await file.text()));
                } catch {
                  fail(true);
                }
            }}
          />
        </label>
        <details>
          <summary className="link cursor-pointer">
            Reference file format
          </summary>
          <pre className="overflow-auto bg-slate-50 p-4 mt-3">
            {JSON.stringify(
              [
                {
                  noteId: notes[0]?.id || "local-note-id",
                  subjective: "...",
                  objective: "...",
                  assessment: "...",
                  plan: "...",
                },
              ],
              null,
              2,
            )}
          </pre>
        </details>
        {error && (
          <p role="alert" className="alert">
            Check the JSON format and use one entry per unique note ID.
          </p>
        )}
        {refs.length > 0 && (
          <>
            <p>
              {matches.length} of {refs.length} reference notes matched by ID.
              Unmatched IDs are excluded.
            </p>
            {matches.length > 0 && (
              <h2>
                {((100 * score) / (4 * matches.length)).toFixed(1)}% · {score}/
                {4 * matches.length} sections
              </h2>
            )}
            {matches.map((m) => (
              <div key={m.id} className="line">
                <span>{m.id}</span>
                <strong>
                  {m.missed.length
                    ? "Differences in " + m.missed.join(", ")
                    : "All sections match"}
                </strong>
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
