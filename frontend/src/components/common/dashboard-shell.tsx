"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Sidebar } from "./sidebar";
import { Header } from "./header";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useCurrentUser, AUTH_QUERY_KEY } from "@/src/features/auth/auth.hooks";
import { PageSkeleton } from "./visit-skeletons";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const isLoginPage = pathname === "/login";

  const {
    data: user,
    isPending,
    isError,
    refetch,
  } = useCurrentUser(!isLoginPage);

  useEffect(() => {
    if (isLoginPage || isPending || isError) return;

    if (!user) {
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== AUTH_QUERY_KEY[0],
      });

      router.replace("/login");
    }
  }, [user, isPending, isError, isLoginPage, router, queryClient]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (isError && !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-sm text-red-600">Unable to verify your session.</p>

        <Button onClick={() => refetch()}>Retry</Button>
      </div>
    );
  }

  if (isPending || !user) {
    return (
      <div className="min-h-screen bg-[#f5f8f9] lg:pl-60">
        <Sidebar />

        <div className="h-16 border-b bg-white" />

        <main className="mx-auto max-w-7xl p-4 sm:p-8 xl:p-10">
          <PageSkeleton screen="dashboard" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f8f9] lg:pl-60">
      <Sidebar />
      <Header user={user} />

      <main className="mx-auto max-w-7xl p-4 sm:p-8 xl:p-10">{children}</main>
    </div>
  );
}
