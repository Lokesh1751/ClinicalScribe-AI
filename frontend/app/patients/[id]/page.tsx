"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePatients } from "@/src/features/patients/patient.hooks";
import { usePatientEncounters } from "@/src/features/encounters/encounter.hooks";
import type { Encounter } from "@/src/features/encounters/encounter.types";
import { ConsultationForm } from "@/src/features/encounters/consultation-form";
import {
  createEncounter,
  verifiedVisit,
  type Consultation,
} from "@/src/features/encounters/new-consultation";
import { useCreateDocumentationSession } from "@/src/features/documentation/documentation.hooks";
import {
  useSessions,
  useNotes,
  errorText,
  type Session,
} from "@/src/features/clinical-notes/api";

import { apiClient } from "@/src/lib/api-client";

async function getSoap(e: Encounter): Promise<string[]> {
  const pid = Number(e.pid),
    eid = Number(e.eid);
  if (![pid, eid].every((v) => Number.isSafeInteger(v) && v > 0))
    throw Error("Invalid patient or encounter number.");
  const { data } = await apiClient.get<unknown>(
    `/ehr/soap-notes/${pid}/${eid}`,
    { headers: { "Cache-Control": "no-cache" } },
  );
  if (
    !Array.isArray(data) ||
    !data.every(
      (row) =>
        row &&
        Number(row.pid) === pid &&
        (row.eid === undefined || Number(row.eid) === eid) &&
        Number.isSafeInteger(Number(row.id)) &&
        Number(row.id) > 0 &&
        ["subjective", "objective", "assessment", "plan"].every(
          (k) => row[k] === null || typeof row[k] === "string",
        ),
    )
  )
    throw Error("Could not verify the OpenEMR SOAP response.");
  return data.map((row) => String(row.id));
}

export default function Page() {
  const { id } = useParams<{ id: string }>();
  return <Patient key={id} id={id} />;
}

function Patient({ id }: { id: string }) {
  const router = useRouter();
  const patientQuery = usePatients();
  const patient = patientQuery.data?.find((p) => p.uuid === id);
  const visits = usePatientEncounters(id);
  const sessions = useSessions();
  const notes = useNotes();
  const create = useCreateDocumentationSession();
  const lock = useRef(false);
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [target, setTarget] = useState("");
  const [view, setView] = useState<{
    visit: Encounter;
    soap: string[];
    choices: Session[];
  } | null>(null);
  const [retry, setRetry] = useState<Encounter | null>(null);
  const rows = (visits.data ?? []).filter((e) => e.puuid === id);
  const newVisit = useMutation({
    mutationFn: (body: Consultation) => createEncounter(id, body),
    retry: false,
  });
  const busy = !!target;
  const loading =
    visits.isPending || sessions.isPending || patientQuery.isPending;
  const refreshing =
    visits.isFetching ||
    sessions.isFetching ||
    patientQuery.isFetching ||
    notes.isFetching;
  const missingHistory =
    visits.isError &&
    !visits.data?.length &&
    errorText(visits.error).trim() === "EHR API request failed with status 404";
  const creationBlocked =
    busy ||
    visits.isFetching ||
    sessions.isFetching ||
    patientQuery.isFetching ||
    !patient ||
    (visits.isError && !missingHistory) ||
    sessions.isPending ||
    sessions.isError ||
    patientQuery.isError;
  const blocked = creationBlocked || visits.isError;
  const matches = (e: Encounter, list: Session[]) =>
    list.filter((s) => s.ehrPatientId === id && s.ehrEncounterId === e.euuid);
  function route(s: Session) {
    const linked = notes.data?.filter(
      (n) => n.transcription?.sessionId === s.id,
    );
    return linked?.length === 1
      ? "/clinical-notes/" + linked[0].id
      : "/sessions/" + s.id;
  }
  async function refresh() {
    await Promise.all([
      visits.refetch(),
      sessions.refetch(),
      patientQuery.refetch(),
      notes.refetch(),
    ]);
  }
  async function start(request: Consultation | Encounter, document = false) {
    if (lock.current || ("euuid" in request ? blocked : creationBlocked))
      return;
    lock.current = true;

    setRetry(null);
    setView(null);
    setMessage("");
    setTarget("euuid" in request ? request.euuid : "new");
    let hint =
      "Check the encounter list in OpenEMR before submitting another consultation.";
    try {
      let encounter: Encounter;
      if ("euuid" in request) encounter = request;
      else {
        const response = await newVisit.mutateAsync(request);
        hint =
          "The visit may already be saved. Refresh and check OpenEMR before submitting again.";
        const updated = await visits.refetch({ throwOnError: true });
        const found = verifiedVisit(
          response,
          rows,
          updated.data ?? [],
          id,
          request,
        );
        if (!found)
          throw Error(
            "Could not confirm the new encounter. If it appears below, start documentation from that row.",
          );
        encounter = found;
      }
      if (
        !encounter.euuid ||
        encounter.puuid !== id ||
        String(encounter.pid) !== String(patient?.pid)
      )
        throw Error("Patient or visit mismatch.");
      hint = "Encounter #" + encounter.eid + " was found. Do not recreate it.";
      setRetry(encounter);
      let soap: string[] = [];
      let soapUnverified = false;
      if ("euuid" in request) {
        const current = await visits.refetch({ throwOnError: true });
        if (
          !current.data?.some(
            (v) =>
              v.euuid === encounter.euuid &&
              v.puuid === id &&
              String(v.pid) === String(encounter.pid) &&
              String(v.eid) === String(encounter.eid),
          )
        ) {
          setRetry(null);
          throw Error(
            "This visit no longer matches the patient. Check OpenEMR.",
          );
        }
        try {
          soap = await getSoap(encounter);
        } catch (error) {
          if (
            errorText(error).trim() !== "EHR API request failed with status 404"
          ) {
            throw error;
          }

          soapUnverified = true;

          setMessage(
            "SOAP note could not be verified. Check OpenEMR before starting documentation.",
          );
        }
      }
      hint =
        "Session lookup failed for encounter #" +
        encounter.eid +
        ". Retry from its row.";
      function finish(choices: Session[]) {
        setOpen(false);
        if (soapUnverified) {
          const confirmed = window.confirm(
            `Have you verified that patient #${encounter.pid}, encounter #${encounter.eid} has no SOAP note in OpenEMR?`,
          );

          if (!confirmed) return finish([]);
        }
        setRetry(null);
        setView({ visit: encounter, soap, choices });
        setTarget("");
        lock.current = false;
      }
      if (soap.length) return finish([]);
      const latest = await sessions.refetch({ throwOnError: true });
      if (!latest.data) throw Error("Session history unavailable.");
      const existing = matches(encounter, latest.data);
      if (("euuid" in request && !document) || existing.length > 1)
        return finish(existing);
      if (existing.length === 1) {
        router.push(route(existing[0]));
        return;
      }
      setRetry(null);
      hint =
        "Check sessions for encounter #" +
        encounter.eid +
        " before retrying. Do not recreate the visit.";
      const session = await create.mutateAsync({
        ehrPatientId: id,
        ehrEncounterId: encounter.euuid,
        ...(encounter.provider_uuid
          ? { ehrPractitionerId: encounter.provider_uuid }
          : {}),
      });
      if (
        !session?.id ||
        session.ehrPatientId !== id ||
        session.ehrEncounterId !== encounter.euuid
      )
        throw Error("Unable to verify the session response.");
      router.push("/sessions/" + encodeURIComponent(session.id));
    } catch (error) {
      setOpen(false);
      setMessage(errorText(error) + " " + hint);
      await Promise.all([visits.refetch(), sessions.refetch()]);
      setTarget("");
      lock.current = false;
    }
  }
  function actions(e: Encounter) {
    if (
      !open &&
      view?.visit.euuid === e.euuid &&
      view.visit.eid === e.eid &&
      view.visit.pid === e.pid
    ) {
      const ids = new Set(matches(e, sessions.data ?? []).map((s) => s.id));
      const linked = (notes.data ?? []).filter(
        (n) =>
          ids.has(n.transcription?.sessionId) &&
          n.ehrDocumentId &&
          view.soap.includes(String(n.ehrDocumentId)),
      );
      return (
        <div className="grid gap-2 justify-items-start" aria-live="polite">
          {view.soap.length ? (
            <>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-sm font-medium text-teal-800">
                Documented in EHR
              </span>
              {linked.map((n) => (
                <Link
                  key={n.id}
                  className="link"
                  href={"/clinical-notes/" + encodeURIComponent(n.id)}
                >
                  View clinical note #{n.ehrDocumentId}
                </Link>
              ))}
            </>
          ) : view.choices.length ? (
            view.choices.map((s) => (
              <Link key={s.id} className="link" href={route(s)}>
                {route(s).startsWith("/clinical-notes/")
                  ? "View clinical note"
                  : "Resume documentation"}
                {view.choices.length > 1 ? " · " + s.id.slice(0, 8) : ""}
              </Link>
            ))
          ) : (
            <Button disabled={blocked} onClick={() => start(e, true)}>
              Start AI documentation
            </Button>
          )}
          <button
            type="button"
            className="link"
            disabled={blocked}
            onClick={() => start(e)}
          >
            Check again
          </button>
        </div>
      );
    }
    const saved = matches(e, sessions.data ?? []);
    const pending = saved.length === 1 ? saved[0] : undefined;
    if (
      pending?.id &&
      pending.status === "CREATED" &&
      e.euuid &&
      String(e.pid) === String(patient?.pid) &&
      !sessions.isError &&
      !notes.isError &&
      notes.data &&
      !notes.data.some((n) => n.transcription?.sessionId === pending.id)
    ) {
      return (
        <Button
          type="button"
          disabled={blocked || open || notes.isFetching}
          onClick={() =>
            router.push("/sessions/" + encodeURIComponent(pending.id))
          }
        >
          Start documentation
        </Button>
      );
    }
    if (pending?.status === "CREATED" && notes.isPending)
      return <Skeleton className="h-10 w-44" />;
    return (
      <Button
        disabled={
          blocked || open || !e.euuid || String(e.pid) !== String(patient?.pid)
        }
        onClick={() => start(e)}
      >
        {target === e.euuid ? "Checking…" : "View encounter"}
      </Button>
    );
  }
  return (
    <div className="stack">
      <Link className="link" href="/patients">
        ← Back to patients
      </Link>
      <div className="line">
        <div>
          <h1>
            {patient
              ? [patient.fname, patient.lname].join(" ").trim() ||
                "Patient encounters"
              : "Patient encounters"}
          </h1>
          <p className="sub">
            {patient && "Patient #" + patient.pid + " · "}Select an existing
            visit or create a new consultation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy || refreshing}
            onClick={() => {
              setView(null);
              setRetry(null);
              setMessage("");
              void refresh();
            }}
          >
            <RefreshCw className={refreshing ? "animate-spin" : ""} />
            Refresh
          </Button>
          {!open && (
            <Button
              disabled={creationBlocked}
              onClick={() => {
                setMessage("");
                setRetry(null);
                setView(null);
                setOpen(true);
              }}
            >
              <Plus />
              New Consultation
            </Button>
          )}
        </div>
      </div>
      {message && (
        <p role="alert" className="alert">
          {message}
        </p>
      )}
      {!loading &&
        ((visits.isError && !missingHistory) ||
          sessions.isError ||
          patientQuery.isError ||
          !patient) && (
          <p className="alert" role="alert">
            {sessions.isError
              ? "Unable to check documentation sessions. Verify GET /documentation-sessions."
              : "Could not verify the patient and encounters in OpenEMR."}{" "}
            Refresh to try again.
          </p>
        )}
      {retry && message && (
        <Button disabled={blocked} onClick={() => start(retry)}>
          Retry encounter check
        </Button>
      )}
      {open && (
        <ConsultationForm
          visits={rows}
          busy={creationBlocked}
          cancel={() => setOpen(false)}
          submit={start}
        />
      )}
      <section className="panel stack">
        <div className="line">
          <h2>Encounter history</h2>
          {!visits.isPending && !visits.isError && (
            <span className="sub">{rows.length} visits</span>
          )}
        </div>
        {loading ? (
          <div className="stack" role="status">
            <span className="sr-only">Loading encounters</span>
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16" />
            ))}
          </div>
        ) : missingHistory ? (
          <p className="sub">
            OpenEMR returned no visit history (404). You can create a new
            consultation for this patient. Check OpenEMR before repeating a
            previous submission.
          </p>
        ) : rows.length ? (
          <div>
            {rows.map((e) => (
              <div key={e.euuid} className="entry">
                <div className="flex-1 min-w-44">
                  <strong>
                    #{e.eid} · {e.reason || "Visit"}
                  </strong>
                  <p className="sub">
                    {[e.date?.slice(0, 10), e.pc_catname, e.facility_name]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {actions(e)}
              </div>
            ))}
          </div>
        ) : (
          !visits.isError && (
            <p className="sub">
              No encounters yet. Choose New Consultation to create the first
              one.
            </p>
          )
        )}
      </section>
    </div>
  );
}
