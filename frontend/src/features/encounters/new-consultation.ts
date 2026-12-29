import { apiClient } from "@/src/lib/api-client";
import type { Encounter } from "./encounter.types";

export type Consultation = {
  reason: string;
  date: string;
  facility_id: number;
  pc_catid: number;
};

export async function createEncounter(
  id: string,
  body: Consultation,
): Promise<unknown> {
  const { data } = await apiClient.post(
    "/ehr/patients/" + encodeURIComponent(id) + "/encounters",
    body,
  );
  if (
    data?.success === false ||
    data?.validationErrors?.length ||
    data?.internalErrors?.length
  )
    throw Error("OpenEMR reported an error creating the visit.");
  return data;
}

export function verifiedVisit(
  response: unknown,
  before: Encounter[],
  after: Encounter[],
  patientId: string,
  body: Consultation,
) {
  if (!response || typeof response !== "object") return;
  const data = "data" in response ? response.data : response;
  const row = Array.isArray(data) ? (data.length === 1 ? data[0] : null) : data;
  if (!row || typeof row !== "object" || (row.puuid && row.puuid !== patientId))
    return;
  const uuid = row.euuid ?? row.ehrEncounterId ?? row.uuid;
  if (!uuid && !row.eid) return;
  const matches = after.filter(
    (e) =>
      e.puuid === patientId &&
      e.euuid &&
      !before.some((old) => old.euuid === e.euuid) &&
      (!uuid || uuid === e.euuid) &&
      (row.eid == null || String(e.eid) === String(row.eid)) &&
      e.date?.slice(0, 10) === body.date &&
      e.reason?.trim() === body.reason &&
      String(e.facility_id) === String(body.facility_id) &&
      String(e.pc_catid) === String(body.pc_catid),
  );
  return matches.length === 1 ? matches[0] : undefined;
}
