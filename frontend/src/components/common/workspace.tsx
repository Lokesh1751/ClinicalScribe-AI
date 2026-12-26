"use client";
import Link from "next/link";
import { Plus, ChevronRight } from "lucide-react";
import { usePatients } from "@/src/features/patients/patient.hooks";
import { stage, type Note, errorText } from "@/src/features/clinical-notes/api";
export function Title({
  title,
  hint,
  create = false,
}: {
  title: string;
  hint: string;
  create?: boolean;
}) {
  return (
    <div className="line">
      <div>
        <h1>{title}</h1>
        <p className="sub mt-1">{hint}</p>
      </div>
      {create && (
        <Link className="action" href="/patients">
          <Plus size={17} />
          New session
        </Link>
      )}
    </div>
  );
}
export function Failure({
  error,
  reload,
}: {
  error: unknown;
  reload: () => void;
}) {
  return (
    <div role="alert" className="alert">
      {errorText(error)}{" "}
      <button className="link" onClick={() => reload()}>
        Refresh
      </button>
    </div>
  );
}
export function Entries({ notes }: { notes: Note[] }) {
  const { data } = usePatients();
  return notes.length ? (
    <div>
      {notes.map((n) => {
        const s = n.transcription?.session;
        const p = data?.find((p) => p.uuid === s?.ehrPatientId);
        return (
          <Link key={n.id} className="entry" href={"/clinical-notes/" + n.id}>
            <div className="flex-1 min-w-36">
              <strong>
                {p
                  ? [p.fname, p.lname].join(" ").trim() || "Patient " + p.pid
                  : "Note " + n.id.slice(0, 8)}
              </strong>
              <div className="sub">
                {new Date(n.createdAt).toLocaleString()} · {n.id.slice(0, 8)}
              </div>
            </div>
            <span className="rounded-full bg-teal-50 text-teal-900 px-3 py-1 text-xs font-medium">
              {stage(n)}
            </span>
            <ChevronRight size={16} />
          </Link>
        );
      })}
    </div>
  ) : (
    <p className="sub py-5">
      No matching notes.{" "}
      <Link className="link" href="/patients">
        Choose a patient
      </Link>
    </p>
  );
}
