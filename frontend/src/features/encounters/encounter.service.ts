import { apiClient } from "../../lib/api-client";
import type { EncountersResponse } from "./encounter.types";

export async function getPatientEncounters(patientId: string) {
  const response = await apiClient.get<EncountersResponse>(
    `/ehr/patients/${encodeURIComponent(patientId)}/encounters`,
  );

  if (!Array.isArray(response.data.data)) {
    throw new Error("Invalid EHR encounters response");
  }

  return response.data.data;
}
