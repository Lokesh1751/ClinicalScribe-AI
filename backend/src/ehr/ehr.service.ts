import {
  Injectable,
  Logger,
  BadGatewayException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { CreateSoapNoteDto } from './dto/create-soap-note.dto.js';
import { CreateEncounterDto } from './dto/create-encounter.dto.js';

const identifier = z
  .union([z.number(), z.string().regex(/^[1-9]\d*$/)])
  .transform(Number)
  .refine((n) => Number.isSafeInteger(n) && n > 0);
const soap = z.object({
  subjective: z.string(),
  objective: z.string(),
  assessment: z.string(),
  plan: z.string(),
});

@Injectable()
export class EhrService {
  private readonly logger = new Logger(EhrService.name);
  private accessToken: string | null = null;
  private tokenExpiresAt = 0;
  constructor(private readonly configService: ConfigService) {}
  private get baseUrl() {
    return this.configService
      .getOrThrow<string>('EHR_BASE_URL')
      .replace(/\/+$/, '');
  }
  private get site() {
    return this.configService.get<string>('EHR_SITE', 'default');
  }
  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt)
      return this.accessToken;
    const body = new URLSearchParams({
      grant_type: 'password',
      client_id: this.configService.getOrThrow<string>('EHR_CLIENT_ID'),
      username: this.configService.getOrThrow<string>('EHR_USERNAME'),
      password: this.configService.getOrThrow<string>('EHR_PASSWORD'),
      scope: this.configService.getOrThrow<string>('EHR_SCOPE'),
      user_role: 'users',
    });
    const secret = this.configService.get<string>('EHR_CLIENT_SECRET');
    if (secret) body.set('client_secret', secret);
    try {
      const response = await fetch(
        `${this.baseUrl}/oauth2/${this.site}/token`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!response.ok) {
        const errorBody = await response.json().catch(() => null);

        this.logger.error({
          status: response.status,
          error: errorBody?.error,
          description: errorBody?.error_description,
          hint: errorBody?.hint,
          message: errorBody?.message,
        });

        throw new BadGatewayException('EHR authentication failed');
      }
      const data = await response.json();
      if (typeof data?.access_token !== 'string' || !data.access_token)
        throw new BadGatewayException('EHR access token not received');
      this.accessToken = data.access_token;
      this.tokenExpiresAt =
        Date.now() + Math.max(0, Number(data.expires_in ?? 300) - 30) * 1000;
      return data.access_token;
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException(
        'Unable to connect to EHR authentication server',
      );
    }
  }
  private async ehrRequest(
    endpoint: string,
    method: 'GET' | 'POST' = 'GET',
    body?: unknown,
  ) {
    const token = await this.getAccessToken();
    try {
      const response = await fetch(
        `${this.baseUrl}/apis/${this.site}/api${endpoint}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
          cache: 'no-store',
        },
      );
      this.logger.log(`EHR ${method} response: ${response.status}`);
      if (response.status === 401) {
        this.accessToken = null;
        this.tokenExpiresAt = 0;
      }
      if (!response.ok) {
        const errorBody = await response.text();

        this.logger.error(
          JSON.stringify(
            {
              method,
              status: response.status,
              responseBody: errorBody,
            },
            null,
            2,
          ),
        );

        throw new BadGatewayException({
          message: `EHR API request failed with status ${response.status}`,
          details: errorBody,
        });
      }
      return await response.json();
    } catch (error) {
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException('Unable to communicate with EHR');
    }
  }
  async getPatients() {
    return this.ehrRequest('/patient');
  }
  async getPatientEncounters(patientId: string) {
    return this.ehrRequest(
      `/patient/${encodeURIComponent(patientId)}/encounter`,
    );
  }
  async createSoapNote(dto: CreateSoapNoteDto) {
    const { pid, eid, ...note } = dto;
    return this.ehrRequest(
      `/patient/${pid}/encounter/${eid}/soap_note`,
      'POST',
      note,
    );
  }
  async getSoapNote(pid: number, eid: number, sid: number) {
    return this.ehrRequest(`/patient/${pid}/encounter/${eid}/soap_note/${sid}`);
  }
  async getSoapNotes(pid: number, eid: number) {
    return this.ehrRequest(`/patient/${pid}/encounter/${eid}/soap_note`);
  }

  async resolveEncounter(session: {
    ehrPatientId: string | null;
    ehrEncounterId: string | null;
  }) {
    const { ehrPatientId, ehrEncounterId } = session;
    if (!ehrPatientId || !ehrEncounterId)
      throw new BadRequestException('Missing EHR patient or encounter ID');
    const result = z
      .object({
        data: z.array(z.unknown()),
        validationErrors: z.array(z.unknown()).max(0).optional(),
        internalErrors: z.array(z.unknown()).max(0).optional(),
      })
      .safeParse(await this.getPatientEncounters(ehrPatientId));
    if (!result.success)
      throw new BadGatewayException('Invalid EHR encounter response');
    const matching = z.object({
      puuid: z.literal(ehrPatientId),
      euuid: z.literal(ehrEncounterId),
    });
    const rows = result.data.data.filter(
      (row) => matching.safeParse(row).success,
    );
    if (!rows.length)
      throw new NotFoundException('Matching EHR encounter not found');
    const ids = z
      .object({ pid: identifier, eid: identifier })
      .safeParse(rows[0]);
    if (rows.length !== 1 || !ids.success)
      throw new BadGatewayException('Invalid or ambiguous EHR encounter');
    return ids.data;
  }

  async readLinkedSoap(
    session: { ehrPatientId: string | null; ehrEncounterId: string | null },
    documentId: string,
  ) {
    const sid = identifier.safeParse(documentId);
    if (!sid.success) throw new BadRequestException('Invalid EHR document ID');
    const { pid, eid } = await this.resolveEncounter(session);
    const result = soap
      .extend({
        id: identifier,
        pid: identifier,
        eid: identifier.optional(),
        activity: identifier.optional(),
      })
      .safeParse(await this.getSoapNote(pid, eid, sid.data));
    if (
      !result.success ||
      result.data.id !== sid.data ||
      result.data.pid !== pid ||
      (result.data.eid !== undefined && result.data.eid !== eid) ||
      (result.data.activity !== undefined && result.data.activity !== 1)
    )
      throw new BadGatewayException(
        'Cannot verify the active SOAP note for this visit. Check OpenEMR.',
      );
    return soap.parse(result.data);
  }
  async createEncounter(patientId: string, dto: CreateEncounterDto) {
    const response = await this.ehrRequest(
      `/patient/${encodeURIComponent(patientId)}/encounter`,
      'POST',
      {
        date: dto.date,
        reason: dto.reason,
        facility_id: dto.facility_id,
        pc_catid: dto.pc_catid,
        class_code: 'AMB',
      },
    );

    if (
      Object.keys(response?.validationErrors ?? {}).length ||
      Object.keys(response?.internalErrors ?? {}).length
    ) {
      throw new BadGatewayException({
        message: 'EHR encounter creation failed',
        validationErrors: response.validationErrors,
        internalErrors: response.internalErrors,
      });
    }

    return response;
  }

}
