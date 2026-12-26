"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CalendarDays, LoaderCircle, Mic } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table";

import { usePatientEncounters } from "../../../src/features/encounters/encounter.hooks";
import { useCreateDocumentationSession } from "../../../src/features/documentation/documentation.hooks";
import type { Encounter } from "../../../src/features/encounters/encounter.types";

export default function PatientEncountersPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const {
    data: encounters = [],
    isPending,
    isError,
    refetch,
  } = usePatientEncounters(id);

  const createSession = useCreateDocumentationSession();

  function handleStartDocumentation(encounter: Encounter) {
    if (encounter.puuid !== id || !encounter.euuid) {
      return;
    }

    createSession.mutate(
      {
        ehrPatientId: id,
        ehrEncounterId: encounter.euuid,
        ...(encounter.provider_uuid && {
          ehrPractitionerId: encounter.provider_uuid,
        }),
      },
      {
        onSuccess: (session) => {
          router.push(`/sessions/${session.id}`);
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/patients"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Back to patients
      </Link>

      <div>
        <h2 className="text-2xl font-semibold tracking-tight">
          Patient Encounters
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          Select the encounter for your synthetic consultation.
        </p>
      </div>

      {createSession.isError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Unable to create documentation session. Please try again.
        </div>
      )}

      <Card>
        <CardContent className="p-6">
          {isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="space-y-4 py-12 text-center">
              <p className="text-sm text-muted-foreground">
                Unable to fetch patient encounters.
              </p>

              <Button onClick={() => refetch()}>Try again</Button>
            </div>
          ) : encounters.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <CalendarDays className="size-8 text-muted-foreground" />

              <p className="text-sm text-muted-foreground">
                No encounters available.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Encounter ID</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Visit Type</TableHead>
                    <TableHead>Facility</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {encounters.map((encounter) => (
                    <TableRow key={encounter.euuid}>
                      <TableCell>#{encounter.eid}</TableCell>

                      <TableCell>{encounter.date?.slice(0, 10)}</TableCell>

                      <TableCell className="font-medium">
                        {encounter.reason || "—"}
                      </TableCell>

                      <TableCell>{encounter.pc_catname || "—"}</TableCell>

                      <TableCell>{encounter.facility_name || "—"}</TableCell>

                      <TableCell className="text-right">
                        <Button
                          disabled={
                            createSession.isPending || encounter.puuid !== id
                          }
                          onClick={() => handleStartDocumentation(encounter)}
                        >
                          {createSession.isPending &&
                          createSession.variables?.ehrEncounterId ===
                            encounter.euuid ? (
                            <LoaderCircle className="size-4 animate-spin" />
                          ) : (
                            <Mic className="size-4" />
                          )}
                          Start Documentation
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
