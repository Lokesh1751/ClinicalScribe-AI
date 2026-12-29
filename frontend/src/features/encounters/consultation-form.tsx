"use client";
import { VISIT_CATEGORIES } from "@/src/constants/visit-categories";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { Consultation } from "./new-consultation";
import type { Encounter } from "./encounter.types";

function today() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

const FACILITIES = [{ id: 3, name: "Great Clinic" }] as const;

export function ConsultationForm({
  busy,
  cancel,
  submit,
}: {
  visits?: Encounter[];
  busy: boolean;
  cancel: () => void;
  submit: (body: Consultation) => void;
}) {
  const [reason, setReason] = useState("");
  const [facility, setFacility] = useState("");
  const [category, setCategory] = useState("");

  const selectedFacility =
    FACILITIES.length === 1
      ? FACILITIES[0]
      : FACILITIES.find(({ id }) => String(id) === facility);
  const selectedCategory = VISIT_CATEGORIES.find(
    ({ id }) => String(id) === category,
  );
  const ready = Boolean(reason.trim() && selectedFacility && selectedCategory);
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || !ready || !selectedFacility || !selectedCategory) return;
        const data = new FormData(e.currentTarget);
        submit({
          date: String(data.get("date")),
          reason: reason.trim(),
          facility_id: selectedFacility.id,
          pc_catid: selectedCategory.id,
        });
      }}
    >
      <div>
        <h2>New consultation</h2>
        <p className="sub">
          Choose a facility and visit category for this synthetic consultation.
        </p>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-3" disabled={busy}>
        <label className="grid gap-2 sm:col-span-3">
          Reason for visit
          <input
            className="field w-full"
            required
            maxLength={255}
            placeholder="e.g. Right knee pain for three weeks"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </label>
        <label className="grid gap-2 min-w-0">
          Visit date
          <input
            className="field w-full"
            type="date"
            name="date"
            defaultValue={today()}
            required
          />
        </label>
        <label className="grid gap-2 min-w-0">
          Facility
          <select
            className="field w-full"
            name="facility"
            required
            value={selectedFacility?.id ?? ""}
            onChange={(e) => setFacility(e.target.value)}
          >
            {FACILITIES.length > 1 && (
              <option value="" disabled>
                Select a facility
              </option>
            )}
            {FACILITIES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 min-w-0">
          Visit category
          <select
            className="field w-full"
            name="category"
            required
            value={selectedCategory?.id ?? ""}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="" disabled>
              Select a category
            </option>
            {VISIT_CATEGORIES.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <div className="flex gap-3 justify-end flex-wrap">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={cancel}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !ready}>
          {busy ? "Creating visit…" : "Create visit and start"}
        </Button>
      </div>
    </form>
  );
}
