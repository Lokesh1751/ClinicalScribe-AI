# ClinicalScribe AI

Use only scripted or synthetic audio and dedicated synthetic encounters in a test sandbox. This frontend has no authentication. Keep credentials on the backend.

## Run locally

Use Node 24 and start the Nest API with CORS enabled for http://localhost:3000. In this folder run

    cp -n .env.example .env.local
    npm ci
    npm run dev

Open http://localhost:3000. Adjust the two public URLs before startup if needed. Keep an existing .env.local when replacing the frontend. Run npm run lint and npm run build for checks.

## API assumptions

All paths are relative to NEXT_PUBLIC_API_BASE_URL. Check routes against your Nest controllers. The clinical API is in src/features/clinical-notes/api.ts.

- GET /ehr/patients and GET /ehr/patients/:uuid/encounters return an object with a data array.
- POST /documentation-sessions accepts ehrPatientId, ehrEncounterId and optional ehrPractitionerId as UUIDs and returns a session with id. GET on the same path lists sessions. If unavailable, history falls back to visits linked to notes.
- POST /clinical-documentation/generate receives multipart audio and sessionId. Returns sessionId and clinicalNote.id.
- GET /clinical-notes returns notes with transcription. GET /clinical-notes/:id returns one with transcription.session. Use local note IDs for all note routes.
- POST /clinical-notes/:id/sync takes no body. Confirm the patient and encounter first. Only the backend should resolve numeric OpenEMR IDs and enforce atomic duplicate protection. For uncertain writes, reconcile with the encounter before retrying.
- PATCH /clinical-notes/:id/review starts review. Use Open EHR, locate the same patient, encounter and SOAP ID. A clinician must review, edit as needed and sign in OpenEMR.
- PATCH /clinical-notes/:id/review/complete sends reportedBy, signoffObserved=true and optional editTimeMs. The backend should fetch the edited SOAP, preserve originalNote and record REVIEWED or signoffReportedAt. Manual reporting does not verify signatures.

## Metrics

Time active editing separately and enter seconds at completion. Use zero for no edits and leave unknown values blank. Averages include recorded values only. Reference files stay in browser memory. Provide a JSON array with one object per independent reference, for example

    [{"noteId":"local-note-uuid","subjective":"...","objective":"...","assessment":"...","plan":"..."}]

Section match = matching original sections divided by four times the count of matched note IDs. This wording-sensitive measure cannot establish clinical accuracy. Independently assess unsupported facts, omissions, negations and planned versus completed actions with a clinician before publishing results.
