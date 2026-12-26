"use client";
import { useParams, useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FileAudio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Entries, Title, Failure } from "@/src/components/common/workspace";
import {
  useNotes,
  useSessions,
  generate,
  errorText,
} from "@/src/features/clinical-notes/api";
function Preview({ file }: { file: File }) {
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    if (audio.current) audio.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <audio className="w-full" controls ref={audio} />;
}
export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Visit key={id} id={id} />;
}
function Visit({ id }: { id: string }) {
  const q = useNotes(),
    sessions = useSessions(),
    cache = useQueryClient(),
    router = useRouter();
  const visit = sessions.data?.find((s) => s.id === id);
  const notes = q.data?.filter((n) => n.transcription.sessionId === id) ?? [];
  const [file, set] = useState<File>();
  const [confirmed, confirm] = useState(false);
  const mutation = useMutation({
    mutationFn: (file: File) => generate(id, file),
    onSuccess: (note) => router.replace("/clinical-notes/" + note),
    onSettled: () => {
      cache.invalidateQueries({ queryKey: ["notes"] });
      cache.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
  const busy = mutation.isPending || mutation.isSuccess;
  return (
    <div className="stack">
      <Title title="Visit recording" hint={"Session " + id} />
      {visit && (
        <p className="sub">
          Patient {visit.ehrPatientId} · Encounter {visit.ehrEncounterId}
        </p>
      )}
      {q.isError ? (
        <Failure error={q.error} reload={q.refetch} />
      ) : q.isPending || sessions.isPending ? (
        "Checking session…"
      ) : notes.length ? (
        <div className="panel">
          <Entries notes={notes} />
        </div>
      ) : visit && !["CREATED", "FAILED"].includes(visit.status) ? (
        <div className="panel">
          Session is {visit.status}.{" "}
          <button
            className="link"
            onClick={() => {
              q.refetch();
              sessions.refetch();
            }}
          >
            Check again
          </button>
        </div>
      ) : (
        <section className="panel stack max-w-3xl">
          <h2>Upload consultation audio</h2>
          <label className="rounded-xl bg-teal-50/50 border border-dashed border-teal-600/60 p-8 grid justify-items-center gap-3 text-center">
            <FileAudio size={36} className="text-teal-700" />
            Choose a scripted or synthetic recording
            <input
              type="file"
              accept="audio/*"
              className="max-w-full file:bg-white file:rounded-lg file:p-2 file:mr-2 file:border"
              disabled={busy}
              onChange={(e) => {
                set(e.target.files?.[0]);
                confirm(false);
              }}
            />
          </label>
          {file && <Preview file={file} />}
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(e) => confirm(e.target.checked)}
            />{" "}
            This is synthetic or scripted audio for the selected test visit.
          </label>
          {mutation.isError && (
            <div role="alert" className="alert">
              {errorText(mutation.error)} Check the session for an existing
              result before retrying.{" "}
              <button
                className="link"
                onClick={() => {
                  q.refetch();
                  sessions.refetch();
                }}
              >
                Check session
              </button>
            </div>
          )}
          <Button
            disabled={
              !file?.size ||
              !confirmed ||
              busy ||
              q.isFetching ||
              sessions.isFetching
            }
            onClick={() => file && mutation.mutate(file)}
          >
            {busy ? "Processing visit…" : "Generate transcript and SOAP draft"}
          </Button>
          <p className="sub">
            You’ll see the draft before anything is sent to OpenEMR.
          </p>
        </section>
      )}
    </div>
  );
}
