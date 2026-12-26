"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, RefreshCw, ArrowRight, Users } from "lucide-react";

import { usePatients } from "../../src/features/patients/patient.hooks";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function PatientsPage() {
  const [search, setSearch] = useState("");

  const {
    data: patients = [],
    isPending,
    isError,
    isFetching,
    refetch,
  } = usePatients();

  const filteredPatients = patients.filter((patient) => {
    const query = search.trim().toLowerCase();

    const name = `${patient.fname ?? ""} ${patient.lname ?? ""}`.toLowerCase();

    return name.includes(query) || String(patient.pid).includes(query);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Patients</h2>

          <p className="mt-1 text-sm text-muted-foreground">
            Select a synthetic patient from OpenEMR.
          </p>
        </div>

        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />

              <Input
                aria-label="Search patients"
                placeholder="Search by name or patient ID"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="h-10 pl-9"
              />
            </div>

            {!isPending && !isError && (
              <span className="text-sm text-muted-foreground">
                {filteredPatients.length} patients
              </span>
            )}
          </div>

          {isPending ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-14 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="space-y-4 py-12 text-center">
              <p className="text-sm text-muted-foreground">
                Unable to retrieve patients from OpenEMR.
              </p>

              <Button onClick={() => refetch()}>Try again</Button>
            </div>
          ) : filteredPatients.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <Users className="size-8 text-muted-foreground" />

              <p className="text-sm text-muted-foreground">
                No patients found.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Patient</TableHead>
                    <TableHead>Patient ID</TableHead>
                    <TableHead>Date of birth</TableHead>
                    <TableHead>Sex</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {filteredPatients.map((patient) => (
                    <TableRow key={patient.uuid}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 items-center justify-center rounded-full bg-teal-50 font-medium text-teal-700">
                            {patient.fname?.[0]}
                            {patient.lname?.[0]}
                          </div>

                          <span className="font-medium">
                            {patient.fname} {patient.lname}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell>{patient.pid}</TableCell>

                      <TableCell>{patient.DOB ?? "—"}</TableCell>

                      <TableCell>{patient.sex ?? "—"}</TableCell>

                      <TableCell className="text-right">
                        <Link
                          className="link inline-flex items-center gap-2"
                          href={`/patients/${encodeURIComponent(patient.uuid)}`}
                        >
                          View encounters
                          <ArrowRight className="size-4" />
                        </Link>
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
