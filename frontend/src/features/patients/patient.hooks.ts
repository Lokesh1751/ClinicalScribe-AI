import { useQuery } from "@tanstack/react-query";
import { getPatients } from "./patient.service";

export function usePatients() {
  return useQuery({
    queryKey: ["ehr", "patients"],
    queryFn: getPatients,
  });
}
