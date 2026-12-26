import { useQueryClient } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { createDocumentationSession } from "./documentation.service";

export function useCreateDocumentationSession() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: createDocumentationSession,
    retry: false,
    onSuccess: () => {
      cache.invalidateQueries({ queryKey: ["sessions"] });
    },
  });
}
