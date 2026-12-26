export interface Patient {
  pid: number | string;
  uuid: string;
  fname?: string;
  lname?: string;
  DOB?: string;
  sex?: string;
}

export interface PatientsResponse {
  validationErrors: unknown[];
  internalErrors: unknown[];
  data: Patient[];
}
