import { apiClient } from "../../lib/api-client";
import type { PatientsResponse } from "./patient.types";

export async function getPatients() {
  const response = await apiClient.get<PatientsResponse>("/ehr/patients");

  if (!Array.isArray(response.data.data)) {
    throw new Error("Invalid EHR patients response");
  }

  return response.data.data;
}
