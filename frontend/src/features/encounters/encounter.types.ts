export interface Encounter {
  eid: number;
  euuid: string;
  pid: number;
  puuid: string;
  date: string;
  reason: string | null;
  pc_catname: string | null;
  facility_id?: number;
  pc_catid?: number;
  facility_name: string | null;
  provider_uuid: string | null;
}

export interface EncountersResponse {
  validationErrors: unknown[];
  internalErrors: unknown[];
  data: Encounter[];
}
