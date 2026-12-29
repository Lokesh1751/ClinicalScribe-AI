import { apiClient } from "../../lib/api-client";
import type { Encounter, EncountersResponse } from "./encounter.types";

export async function getPatientEncounters(
  patientId: string,
): Promise<Encounter[]> {
  const { status, data } = await apiClient.get<
    EncountersResponse | Encounter[]
  >(`/ehr/patients/${encodeURIComponent(patientId)}/encounters`);
  if (status === 204) return [];
  if (
    !Array.isArray(data) &&
    (Object.keys(data?.validationErrors ?? {}).length ||
      Object.keys(data?.internalErrors ?? {}).length)
  )
    throw new Error("OpenEMR could not load encounter history.");
  const rows = Array.isArray(data) ? data : data?.data;
  if (
    !Array.isArray(rows) ||
    rows.some((row) => !row || row.puuid !== patientId || !row.euuid)
  ) {
    throw new Error("Invalid EHR encounters response");
  }
  return rows;
}
