import { useQuery } from "@tanstack/react-query";
import { getPatientEncounters } from "./encounter.service";

export function usePatientEncounters(patientId: string) {
  return useQuery({
    queryKey: ["ehr", "encounters", patientId],
    queryFn: () => getPatientEncounters(patientId),
    enabled: Boolean(patientId),
  });
}
