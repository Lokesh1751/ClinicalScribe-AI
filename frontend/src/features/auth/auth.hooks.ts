"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isAxiosError } from "axios";
import { authService } from "./auth.service";

export const AUTH_QUERY_KEY = ["auth", "me"] as const;

export function useLogin() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.login,
    retry: false,
    gcTime: 0,

    onSuccess: (data) => {
      queryClient.clear();

      queryClient.setQueryData(
        AUTH_QUERY_KEY,
        data.user,
      );

      router.replace("/dashboard");
    },
  });
}

export function useCurrentUser(enabled = true) {
  const queryClient = useQueryClient();

const query = useQuery({
  queryKey: AUTH_QUERY_KEY,
  enabled,

  queryFn: async () => {
    try {
      return await authService.getCurrentUser();
    } catch (error) {
      if (
        isAxiosError(error) &&
        error.response?.status === 401
      ) {
        return null;
      }

      throw error;
    }
  },

  retry: false,
  staleTime: 60 * 1000,
  refetchOnWindowFocus: "always",
});

  useEffect(() => {
    const verifySession = () => {
      void queryClient.invalidateQueries({
        queryKey: AUTH_QUERY_KEY,
      });
    };

    window.addEventListener(
      "portal:verify",
      verifySession,
    );

    return () => {
      window.removeEventListener(
        "portal:verify",
        verifySession,
      );
    };
  }, [queryClient]);

  return query;
}

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.logout,
    retry: false,

    onSuccess: () => {
      queryClient.clear();

      queryClient.setQueryData(
        AUTH_QUERY_KEY,
        null,
      );

      router.replace("/login");
    },
  });
}