import {
  Injectable,
  Logger,
  BadGatewayException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CreateSoapNoteDto } from './dto/create-soap-note.dto.js';

@Injectable()
export class EhrService {
  private readonly logger = new Logger(EhrService.name);

  private accessToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor(private readonly configService: ConfigService) {}

  private get baseUrl(): string {
    return this.configService
      .getOrThrow<string>('EHR_BASE_URL')
      .replace(/\/+$/, '');
  }

  private get site(): string {
    return this.configService.get<string>('EHR_SITE', 'default');
  }

  private async getAccessToken(): Promise<string> {
    if (
      this.accessToken &&
      Date.now() < this.tokenExpiresAt
    ) {
      return this.accessToken;
    }

    const body = new URLSearchParams({
      grant_type: 'password',
      client_id:
        this.configService.getOrThrow<string>('EHR_CLIENT_ID'),
      username:
        this.configService.getOrThrow<string>('EHR_USERNAME'),
      password:
        this.configService.getOrThrow<string>('EHR_PASSWORD'),
      scope:
        this.configService.getOrThrow<string>('EHR_SCOPE'),
      user_role: 'users',
    });

    const clientSecret = this.configService.get<string>(
      'EHR_CLIENT_SECRET',
    );

    if (clientSecret) {
      body.set('client_secret', clientSecret);
    }

    try {
      this.logger.log('Requesting EHR access token');

      const response = await fetch(
        `${this.baseUrl}/oauth2/${this.site}/token`,
        {
          method: 'POST',
          headers: {
            'Content-Type':
              'application/x-www-form-urlencoded',
            Accept: 'application/json',
          },
          body: body.toString(),
          signal: AbortSignal.timeout(15000),
        },
      );

      this.logger.log(`Token response: ${response.status}`);

      if (!response.ok) {
        throw new BadGatewayException(
          'EHR authentication failed',
        );
      }

      const data = await response.json();

      if (!data.access_token) {
        throw new BadGatewayException(
          'EHR access token not received',
        );
      }

      this.accessToken = data.access_token;

      this.tokenExpiresAt =
        Date.now() +
        Math.max(0, Number(data.expires_in ?? 300) - 30) *
          1000;

      return data.access_token;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      this.logger.error('EHR authentication request failed');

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
      this.logger.log(`${method} ${endpoint}`);

      const response = await fetch(
        `${this.baseUrl}/apis/${this.site}/api${endpoint}`,
        {
          method,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body:
            body === undefined
              ? undefined
              : JSON.stringify(body),
          signal: AbortSignal.timeout(15000),
        },
      );

      this.logger.log(`EHR API response: ${response.status}`);

      if (response.status === 401) {
        this.accessToken = null;
        this.tokenExpiresAt = 0;
      }

      if (!response.ok) {
        throw new BadGatewayException(
          `EHR API request failed with status ${response.status}`,
        );
      }

      return await response.json();
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }

      this.logger.error('EHR request failed');

      throw new BadGatewayException(
        'Unable to communicate with EHR',
      );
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

  async getSoapNote(
    pid: number,
    eid: number,
    sid: number,
  ) {
    return this.ehrRequest(
      `/patient/${pid}/encounter/${eid}/soap_note/${sid}`,
    );
  }
  async getSoapNotes(pid: number, eid: number) {
  return this.ehrRequest(
    `/patient/${pid}/encounter/${eid}/soap_note`,
  );
}
}