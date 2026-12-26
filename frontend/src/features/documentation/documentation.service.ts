import { apiClient } from "../../lib/api-client";

export interface CreateSessionPayload {
  ehrPatientId: string;
  ehrEncounterId: string;
  ehrPractitionerId?: string;
}

export interface DocumentationSession {
  id: string;
  ehrPatientId: string;
  ehrEncounterId: string;
  status: string;
}

export async function createDocumentationSession(
  payload: CreateSessionPayload,
) {
  const response = await apiClient.post<DocumentationSession>(
    "/documentation-sessions",
    payload,
  );

  return response.data;
}
