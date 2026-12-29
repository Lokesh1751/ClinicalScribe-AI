"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Title, Failure } from "@/src/components/common/workspace";
import { usePatients } from "@/src/features/patients/patient.hooks";
import { usePatientEncounters } from "@/src/features/encounters/encounter.hooks";
import { ClinicalNoteSkeleton } from "@/src/components/common/clinical-note-skeleton";
import {
  useNote,
  stage,
  sections,
  updateNote,
  errorText,
  type Note,
  type Action,
} from "@/src/features/clinical-notes/api";
import { apiClient } from "@/src/lib/api-client";
import type { Soap } from "@/src/features/clinical-notes/api";
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const q = useNote(id);
  if (q.isError) return <Failure error={q.error} reload={q.refetch} />;
  if (q.isPending) return <ClinicalNoteSkeleton />;
  return (
    <Detail
      key={id}
      note={q.data as Note & { updatedAt: string }}
      refresh={q.refetch}
      fetching={q.isFetching}
    />
  );
}
function Detail({
  note: n,
  refresh,
  fetching,
}: {
  note: Note & { updatedAt: string };
  refresh: () => void;
  fetching: boolean;
}) {
  const [original, show] = useState(false);
  const t = n.transcription,
    s = t.session;
  const patients = usePatients();
  const encounters = usePatientEncounters(s?.ehrPatientId ?? "");
  const patient = patients.data?.find((p) => p.uuid === s?.ehrPatientId);
  const encounter = encounters.data?.find(
    (e) =>
      e.euuid === s?.ehrEncounterId &&
      e.puuid === s?.ehrPatientId &&
      String(patient?.pid) === String(e.pid),
  );
  const [confirmed, setConfirmed] = useState(false);
  const [observed, setObserved] = useState(false);
  const [name, setName] = useState("");
  const [seconds, setSeconds] = useState("");
  const cache = useQueryClient();

  const [isEditing, setIsEditing] = useState(false);

  const [editedSoap, setEditedSoap] = useState<Soap>(n.currentNote);

  const [editVersion, setEditVersion] = useState(n.updatedAt);

  const canEdit =
    n.status === "DRAFT" && !n.ehrDocumentId && !n.ehrSyncStartedAt;

  const editMutation = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.patch(`/clinical-notes/${n.id}/draft`, {
        ...editedSoap,
        updatedAt: editVersion,
      });

      return data;
    },

    onSuccess: async (data) => {
      cache.setQueryData(["notes", n.id], data.clinicalNote);

      setIsEditing(false);
      setConfirmed(false);

      await cache.invalidateQueries({
        queryKey: ["notes"],
      });
    },
  });

  const handleEdit = () => {
    editMutation.reset();
    setEditedSoap({ ...n.currentNote });
    setEditVersion(n.updatedAt);
    setConfirmed(false);
    show(false);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setEditedSoap({ ...n.currentNote });
    setIsEditing(false);
    editMutation.reset();
  };

  const isValid = sections.every((key) => editedSoap[key]?.trim());
  const m = useMutation({
    mutationFn: (action: Action) => updateNote(n.id, action),
    onSettled: async () => {
      await Promise.all(
        ["notes", "sessions"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  const status = stage(n);
  const busy = m.isPending || fetching;
  const uncertain =
    m.variables?.type === "sync" &&
    (m.isError || m.isSuccess) &&
    !n.ehrDocumentId;
  const soap = original ? n.originalNote : n.currentNote;
  return (
    <div className="stack">
      <Link className="link" href="/clinical-notes">
        ← Clinical notes
      </Link>
      <Title
        title={
          patient
            ? [patient.fname, patient.lname].join(" ").trim() || "Clinical note"
            : "Clinical note"
        }
        hint={"Note " + n.id}
      />
      <div className="panel stack">
        <div className="line">
          <h2>
            {status}
            {n.ehrDocumentId && " · SOAP #" + n.ehrDocumentId}
          </h2>
          <button
            className="link"
            onClick={() => {
              refresh();
              patients.refetch();
              if (s?.ehrPatientId) encounters.refetch();
            }}
          >
            Refresh
          </button>
        </div>
        <p className="sub">
          {encounter
            ? "Patient #" +
              patient?.pid +
              " · Encounter #" +
              encounter.eid +
              " · " +
              encounter.date?.slice(0, 10) +
              " · " +
              (encounter.reason || encounter.pc_catname || "Visit")
            : "Patient " +
              (s?.ehrPatientId || "unknown") +
              " · Encounter " +
              (s?.ehrEncounterId || "unknown")}
        </p>
        {m.isError && (
          <p className="alert" role="alert">
            {errorText(m.error)}
          </p>
        )}
        {status === "Verify sync" || uncertain ? (
          <p className="alert">
            Check this encounter in OpenEMR before any retry. A previous write
            may have succeeded.
          </p>
        ) : (
          status === "Draft" && (
            <>
              {!encounter ||
              !patient ||
              patients.isError ||
              encounters.isError ? (
                <p className="alert">
                  Sync requires a matching OpenEMR patient and encounter. Check
                  the sandbox and refresh.
                </p>
              ) : (
                <div className="line">
                  <label>
                    <input
                      type="checkbox"
                      checked={confirmed}
                      onChange={(e) => setConfirmed(e.target.checked)}
                    />{" "}
                    I checked the draft and confirmed the synthetic patient and
                    visit.
                  </label>
                  <Button
                    disabled={
                      !confirmed ||
                      busy ||
                      isEditing ||
                      editMutation.isPending ||
                      patients.isFetching ||
                      encounters.isFetching ||
                      n.status !== "DRAFT"
                    }
                    onClick={() => m.mutate({ type: "sync" })}
                  >
                    {busy ? "Checking…" : "Send draft to OpenEMR"}
                  </Button>
                </div>
              )}
            </>
          )
        )}
        {status === "In OpenEMR" && (
          <div className="line">
            <span>Start review before editing the SOAP form in OpenEMR.</span>
            <Button
              disabled={busy}
              onClick={() => m.mutate({ type: "review" })}
            >
              Start review
            </Button>
          </div>
        )}
        {status === "In review" && n.ehrDocumentId && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (observed && name.trim() && !busy)
                m.mutate({
                  type: "review/complete",
                  reportedBy: name.trim(),
                  ...(seconds !== ""
                    ? { editTimeMs: Math.round(Number(seconds) * 1000) }
                    : {}),
                });
            }}
          >
            <p>
              Open the matching encounter in{" "}
              <a
                className="link"
                href={
                  process.env.NEXT_PUBLIC_EHR_URL ||
                  "https://eleven.openemr.io/a/openemr"
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                OpenEMR ↗
              </a>
              . The clinician must check, edit if needed, and sign the SOAP form
              there.
            </p>
            <div className="flex flex-wrap gap-4">
              <label>
                Reported by
                <input
                  required
                  className="field block mt-1"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Reviewer name or ID"
                />
              </label>
              <label>
                Active edit time (seconds)
                <input
                  className="field block mt-1"
                  type="number"
                  min="0"
                  max="2147483"
                  step="0.001"
                  placeholder="Optional"
                  value={seconds}
                  onChange={(e) => setSeconds(e.target.value)}
                />
              </label>
            </div>
            <div className="line">
              <label>
                <input
                  type="checkbox"
                  required
                  checked={observed}
                  onChange={(e) => setObserved(e.target.checked)}
                  disabled={isEditing || editMutation.isPending}
                />{" "}
                I observed clinician sign-off for this note in OpenEMR.
              </label>
              <Button
                type="submit"
                disabled={busy || !observed || !name.trim()}
              >
                Record sign-off report
              </Button>
            </div>
          </form>
        )}
        {status === "Sign-off reported" && (
          <p>Manual report recorded. OpenEMR holds the signature.</p>
        )}
      </div>
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <section className="panel flex h-[600px] flex-col gap-5">
          <div className="line shrink-0">
            <h2>{isEditing ? "Edit SOAP note" : "SOAP note"}</h2>

            {!isEditing && (
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  className="link"
                  onClick={() => show(!original)}
                >
                  {original ? "View current" : "View AI original"}
                </button>

                {canEdit && !original && !uncertain && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={handleEdit}
                  >
                    Edit
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto space-y-5 pr-3">
            {sections.map((key) => (
              <article key={key} className="border-t pt-4">
                <h3 className="capitalize font-semibold text-teal-800 mb-2">
                  {key}
                </h3>

                {isEditing ? (
                  <textarea
                    aria-label={key}
                    className="field w-full min-h-28 resize-y leading-6"
                    rows={4}
                    value={editedSoap[key] ?? ""}
                    disabled={editMutation.isPending}
                    onChange={(e) =>
                      setEditedSoap((prev) => ({
                        ...prev,
                        [key]: e.target.value,
                      }))
                    }
                  />
                ) : (
                  <p className="whitespace-pre-wrap leading-6">
                    {soap?.[key] || "Not documented"}
                  </p>
                )}
              </article>
            ))}
          </div>

          {editMutation.isError && (
            <p className="alert" role="alert">
              {errorText(editMutation.error)}
            </p>
          )}

          {isEditing ? (
            <div className="flex justify-end gap-3 shrink-0 border-t pt-4">
              <Button
                type="button"
                variant="outline"
                disabled={editMutation.isPending}
                onClick={handleCancel}
              >
                Cancel
              </Button>

              <Button
                type="button"
                disabled={
                  editMutation.isPending ||
                  !isValid ||
                  !canEdit ||
                  editVersion !== n.updatedAt
                }
                onClick={() => editMutation.mutate()}
              >
                {editMutation.isPending ? "Saving…" : "Save changes"}
              </Button>
            </div>
          ) : (
            <p className="sub shrink-0 border-t pt-3">
              Generation · {(n.processingTimeMs / 1000).toFixed(1)} s
            </p>
          )}

          {isEditing && editVersion !== n.updatedAt && (
            <p className="alert">
              This note has changed. Cancel and reload before editing again.
            </p>
          )}
        </section>

        <section className="panel flex h-[600px] flex-col gap-5">
          <h2 className="shrink-0">Visit transcript</h2>

          <div className="min-h-0 flex-1 overflow-y-auto space-y-5 pr-3">
            {Array.isArray(t.speakers) && t.speakers.length ? (
              t.speakers.map((u, i) => (
                <div key={i}>
                  <div className="text-xs font-semibold text-teal-700 mb-1">
                    Speaker {u.speaker} · {Math.floor(u.start / 60000)}:
                    {String(Math.floor(u.start / 1000) % 60).padStart(2, "0")}
                  </div>

                  <p className="leading-6">{u.text}</p>
                </div>
              ))
            ) : (
              <p>{t.transcript}</p>
            )}
          </div>

          <p className="sub shrink-0 border-t pt-3">
            Transcription · {(t.processingTimeMs / 1000).toFixed(1)} s
          </p>
        </section>
      </div>
    </div>
  );
}
