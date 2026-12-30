"use client";

import {
  ExternalLink,
  LogOut,
  LoaderCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AUTH_QUERY_KEY, useLogout } from "@/src/features/auth/auth.hooks";
import type { User } from "@/src/features/auth/auth.service";
import { useQuery } from "@tanstack/react-query";
interface HeaderProps {
  user: User;
}

export function Header({ user }: HeaderProps) {
  const ehrUrl =
    process.env.NEXT_PUBLIC_EHR_URL ||
    "https://eleven.openemr.io/a/openemr";

  const logout = useLogout();

  const initials = user?.name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();

  return (
    <header className="min-h-16 flex flex-wrap items-center justify-between gap-4 border-b bg-background px-4 sm:px-6 py-3">
      <Badge
        variant="secondary"
        className="bg-teal-50 text-teal-800"
      >
        Synthetic data only
      </Badge>

      <div className="flex items-center gap-4 sm:gap-6">
        {ehrUrl && (
          <a
            href={ehrUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-teal-700 transition-colors"
          >
            Open EHR
            <ExternalLink size={15} />
          </a>
        )}

        <div className="h-8 w-px bg-slate-200" />

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-semibold text-teal-800">
            {initials || "U"}
          </div>

          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-slate-800">
              {user?.name}
            </p>

            <p className="text-xs text-slate-500">
              {user?.email}
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
          className="cursor-pointer text-slate-600 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
          aria-label="Logout"
        >
          {logout.isPending ? (
            <LoaderCircle
              size={16}
              className="animate-spin"
            />
          ) : (
            <LogOut size={16} />
          )}

          <span className="hidden sm:inline">
            {logout.isPending ? "Logging out..." : "Logout"}
          </span>
        </Button>
      </div>

      {logout.isError && (
        <p
          role="alert"
          className="w-full text-right text-sm text-red-600"
        >
          Unable to logout. Please try again.
        </p>
      )}
    </header>
  );
}