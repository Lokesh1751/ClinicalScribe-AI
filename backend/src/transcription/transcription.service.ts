import {
  Injectable,
  BadRequestException,
  BadGatewayException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AssemblyAI } from 'assemblyai';

@Injectable()
export class TranscriptionService {
  private readonly client: AssemblyAI;
  private readonly logger = new Logger(
    TranscriptionService.name,
  );

  constructor(
    private readonly configService: ConfigService,
  ) {
    this.client = new AssemblyAI({
      apiKey:
        this.configService.getOrThrow<string>(
          'ASSEMBLYAI_API_KEY',
        ),
    });
  }

  async transcribe(file: Express.Multer.File) {
    if (!file?.buffer?.length) {
      throw new BadRequestException(
        'Audio file is required',
      );
    }

    const startTime = Date.now();

    try {
      const result =
        await this.client.transcripts.transcribe({
          audio: file.buffer,
          speech_models: ['assemblyai-stt-3-7'],
          speaker_labels: true,
          language_code: 'en',
        });

      if (result.status === 'error') {
        throw new Error('Transcription failed');
      }

      return {
        success: true,
        transcriptionId: result.id,
        transcript: result.text,
        confidence: result.confidence,
        audioDuration: result.audio_duration,
        processingTimeMs: Date.now() - startTime,
        speakers:
          result.utterances?.map((item) => ({
            speaker: item.speaker,
            text: item.text,
            start: item.start,
            end: item.end,
            confidence: item.confidence,
          })) ?? [],
      };
    } catch (error) {
      this.logger.error(
        'Audio transcription failed',
        error instanceof Error
          ? error.name
          : 'Unknown error',
      );

      throw new BadGatewayException(
        'Failed to transcribe audio using AssemblyAI',
      );
    }
  }
}