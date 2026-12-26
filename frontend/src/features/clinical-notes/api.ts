import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { apiClient as api } from "@/src/lib/api-client";
import type { DocumentationSession } from "../documentation/documentation.service";

export const sections = [
  "subjective",
  "objective",
  "assessment",
  "plan",
] as const;
export type Soap = Record<(typeof sections)[number], string>;
export type Transcript = {
  sessionId: string;
  session?: DocumentationSession;
  transcript: string;
  speakers?: { speaker: string; text: string; start: number }[];
  processingTimeMs: number;
  audioDuration?: number;
};
export type Note = {
  id: string;
  createdAt: string;
  status: string;
  currentNote: Soap;
  originalNote: Soap;
  transcription: Transcript;
  processingTimeMs: number;
  ehrDocumentId?: string | null;
  ehrSyncStartedAt?: string | null;
  reviewStartedAt?: string | null;
  signoffReportedAt?: string | null;
  editTimeMs?: number | null;
};
export type Session = DocumentationSession & { createdAt?: string };
export function errorText(error: unknown) {
  if (isAxiosError(error)) {
    const msg = error.response?.data?.message;
    if (typeof msg === "string") return msg;
    if (Array.isArray(msg)) return msg.join(" ");
    return error.response
      ? "Request failed (" + error.response.status + "). Check the backend."
      : "No response from the API. Check the server and connection.";
  }
  return error instanceof Error ? error.message : "Request failed.";
}
function list<T>(value: T[] | { data: T[] }): T[] {
  const rows = Array.isArray(value) ? value : value.data;
  if (!Array.isArray(rows)) throw Error("Unexpected list response");
  return rows;
}
export function useNotes() {
  return useQuery({
    queryKey: ["notes"],
    queryFn: async () => list<Note>((await api.get("/clinical-notes")).data),
  });
}
export function useSessions() {
  return useQuery({
    queryKey: ["sessions"],
    retry: false,
    queryFn: async () =>
      list<Session>((await api.get("/documentation-sessions")).data),
  });
}
export function useNote(id: string) {
  return useQuery({
    queryKey: ["notes", id],
    queryFn: async () => {
      const { data } = await api.get<Note>(
        "/clinical-notes/" + encodeURIComponent(id),
      );
      if (data.id !== id || !data.transcription || !data.currentNote)
        throw Error("Unexpected note response");
      return data;
    },
    staleTime: 0,
  });
}
export async function generate(sessionId: string, file: File) {
  const form = new FormData();
  form.append("sessionId", sessionId);
  form.append("audio", file);
  const { data } = await api.post("/clinical-documentation/generate", form, {
    timeout: 180000,
  });
  if (!data.clinicalNote?.id || data.sessionId !== sessionId)
    throw Error("Check the session before retrying.");
  return data.clinicalNote.id as string;
}
export type Action =
  | { type: "sync" | "review" }
  | { type: "review/complete"; reportedBy: string; editTimeMs?: number };
export async function updateNote(id: string, action: Action) {
  const url = "/clinical-notes/" + encodeURIComponent(id) + "/" + action.type;
  const response =
    action.type === "sync"
      ? await api.post(url, undefined, { timeout: 60000 })
      : await api.patch(
          url,
          action.type === "review/complete"
            ? {
                reportedBy: action.reportedBy,
                signoffObserved: true,
                editTimeMs: action.editTimeMs,
              }
            : undefined,
        );
  if (response.data?.success === false)
    throw Error("Action was not confirmed.");
}
export function stage(n: Note) {
  if (n.status === "SIGNED") return "Signed";
  if (n.signoffReportedAt || n.status === "REVIEWED")
    return "Sign-off reported";
  if (n.status === "IN_REVIEW") return "In review";
  if (n.ehrDocumentId) return "In OpenEMR";
  return n.ehrSyncStartedAt ? "Verify sync" : "Draft";
}
